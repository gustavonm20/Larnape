/**
 * A study session from the screen's side (player, placement test, unplugged
 * session): open it on the first real action, send each answer, and close it
 * when the work ends, the screen is left or the page closes.
 *
 * - Answers wait for the session to open; if it cannot open, they still go, as
 *   answers outside a session (the API accepts that).
 * - Closing waits for the answers still on their way, so the last one counts.
 * - Closing the page sends the end with keepalive. If the browser brings the
 *   page back (back/forward cache), a new session opens on the next action.
 * - The end says whether it was saved, so the screen never claims it was when it
 *   was not.
 */
import { useEffect, useRef } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api, queryKeys } from '../../lib/api.ts';
import type {
  AttemptInput,
  SessionKind,
  SessionResult,
} from '../../../../shared/schemas/engine.ts';
import type { ExerciseView } from '../../../../shared/schemas/episode.ts';
import type { AnswerResult } from './Exercise.tsx';

interface Open {
  id: Promise<number | null>;
  known: number | null;
  startedAt: number;
  pending: Promise<unknown>[];
}

export interface SessionEnd {
  result: SessionResult | null;
  /** "not-started": nothing to save; "failed": the server did not take it. */
  status: 'saved' | 'failed' | 'not-started';
}

function openSession(activityId: string, kind: SessionKind): Open {
  const open: Open = {
    id: api
      .startSession({ activityId, kind })
      .then((r) => r.id)
      .catch(() => null),
    known: null,
    startedAt: Date.now(),
    pending: [],
  };
  void open.id.then((id) => (open.known = id));
  return open;
}

function refresh(client: QueryClient) {
  for (const key of [queryKeys.progress, queryKeys.episodes, queryKeys.activities])
    void client.invalidateQueries({ queryKey: key });
  void client.invalidateQueries({ queryKey: ['edit-room'] });
  void client.invalidateQueries({ queryKey: queryKeys.cards });
  void client.invalidateQueries({ queryKey: queryKeys.review });
}

export function useStudySession(activityId: string, kind: SessionKind) {
  const client = useQueryClient();
  const session = useRef<Open | null>(null);
  const began = useRef(false);
  const scenes = useRef(0);

  useEffect(() => {
    const onPageHide = () => {
      const open = session.current;
      session.current = null;
      if (open?.known != null) {
        const minutes = Math.round((Date.now() - open.startedAt) / 60_000);
        void api
          .finishSession(
            open.known,
            { minutes, scenesCompleted: scenes.current, completed: false },
            true,
          )
          .catch(() => {});
      }
    };
    // Back from the back/forward cache: the old session was closed on the way out.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && began.current && !session.current) {
        session.current = openSession(activityId, kind);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    const latest = session;
    const done = scenes;
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      const open = latest.current;
      latest.current = null;
      if (open) {
        const minutes = Math.round((Date.now() - open.startedAt) / 60_000);
        void Promise.allSettled(open.pending)
          .then(() => open.id)
          .then((id) =>
            id === null
              ? null
              : api.finishSession(id, {
                  minutes,
                  scenesCompleted: done.current,
                  completed: false,
                }),
          )
          .then(() => refresh(client))
          .catch(() => {});
      }
    };
  }, [activityId, kind, client]);

  return {
    /** Opens the session, once. */
    begin() {
      began.current = true;
      session.current ??= openSession(activityId, kind);
    },
    /** How many scenes are done so far (for a session closed half-way). */
    setScenes(n: number) {
      scenes.current = n;
    },
    /** Sends an answer, inside the session when there is one. */
    record(input: Omit<AttemptInput, 'sessionId'>) {
      const open = session.current;
      const sent = (open ? open.id : Promise.resolve(null))
        .then((sessionId) => api.recordAttempt({ ...input, sessionId }))
        .catch(() => {});
      open?.pending.push(sent);
    },
    /** Ends the session after the answers on their way have arrived. */
    async finish(completed: boolean): Promise<SessionEnd> {
      const open = session.current;
      session.current = null;
      if (!open) return { result: null, status: began.current ? 'failed' : 'not-started' };
      await Promise.allSettled(open.pending);
      const id = await open.id;
      if (id === null) return { result: null, status: 'failed' };
      try {
        const result = await api.finishSession(id, {
          minutes: Math.round((Date.now() - open.startedAt) / 60_000),
          scenesCompleted: scenes.current,
          completed,
        });
        refresh(client);
        return { result, status: 'saved' };
      } catch {
        return { result: null, status: 'failed' };
      }
    },
  };
}

/** The attempt sent for an answer (the session id is added by `record`). */
export function attemptOf(
  exercise: ExerciseView,
  result: AnswerResult,
  activityId: string | null,
  firstTry = true,
): Omit<AttemptInput, 'sessionId'> {
  return {
    exerciseId: exercise.id,
    activityId,
    topic: exercise.topic,
    exerciseType: exercise.type,
    difficulty: exercise.difficulty,
    correct: result.grade.correct,
    score: result.grade.score,
    confidence: result.confidence,
    aiUse: result.aiUse,
    hintsUsed: 0,
    timeMs: result.timeMs,
    firstTry,
    answer: result.answer,
  };
}
