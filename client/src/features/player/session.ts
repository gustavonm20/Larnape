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
 * - If the end does not arrive, the session stays open here, so trying again ends
 *   the same one instead of a new and empty one.
 * - The end says whether it was saved, so the screen never claims it was when it
 *   was not.
 */
import { useEffect, useRef } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { startActiveClock, type ActiveClock } from '../../lib/activeTime.ts';
import { api, ApiRequestError, queryKeys } from '../../lib/api.ts';
import type {
  AttemptInput,
  SessionKind,
  SessionResult,
} from '../../../../shared/schemas/engine.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import type { AnswerResult } from './Exercise.tsx';

interface Open {
  id: Promise<number | null>;
  known: number | null;
  clock: ActiveClock;
  pending: Promise<unknown>[];
  /** Answers the server did not take: they go again before the end. */
  unsent: Omit<AttemptInput, 'sessionId'>[];
  /** The work was finished, even if the server has not taken the end yet. */
  completed: boolean;
}

export interface SessionEnd {
  result: SessionResult | null;
  /** "not-started": nothing to save; "failed": the server did not take it. */
  status: 'saved' | 'failed' | 'not-started';
}

function openSession(activityId: string, kind: SessionKind): Open {
  const open: Open = {
    id: Promise.resolve(null),
    known: null,
    clock: startActiveClock(),
    pending: [],
    unsent: [],
    completed: false,
  };
  askForId(open, activityId, kind);
  return open;
}

function askForId(open: Open, activityId: string, kind: SessionKind) {
  open.id = api
    .startSession({ activityId, kind })
    .then((r) => r.id)
    .catch(() => null);
  void open.id.then((id) => (open.known = id));
}

/** Waits for the answers on their way, and sends again the ones that did not arrive. */
async function settleAnswers(open: Open, sessionId: number | null) {
  await Promise.allSettled(open.pending);
  const again = open.unsent.splice(0);
  await Promise.all(
    again.map((input) =>
      api.recordAttempt({ ...input, sessionId }).catch(() => void open.unsent.push(input)),
    ),
  );
}

/** The end is already on the server: only the reply of the first time was lost. */
const alreadyFinished = (error: unknown) =>
  error instanceof ApiRequestError && error.status === 409 && error.body?.error === 'finished';

function refresh(client: QueryClient) {
  for (const key of [queryKeys.progress, queryKeys.report, queryKeys.activities])
    void client.invalidateQueries({ queryKey: key });
  // The open lesson keeps its data while it is on screen: only the lists reload.
  void client.invalidateQueries({ queryKey: queryKeys.study, exact: true });
  void client.invalidateQueries({ queryKey: ['study', 'topic'] });
  void client.invalidateQueries({ queryKey: ['study', 'lesson'], refetchType: 'none' });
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
      open?.clock.stop();
      if (open?.known != null) {
        void api
          .finishSession(
            open.known,
            {
              minutes: open.clock.minutes(),
              scenesCompleted: scenes.current,
              completed: open.completed,
            },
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
        open.clock.stop();
        const minutes = open.clock.minutes();
        void open.id
          .then(async (id) => {
            await settleAnswers(open, id);
            if (id === null) return;
            await api.finishSession(id, {
              minutes,
              scenesCompleted: done.current,
              completed: open.completed,
            });
          })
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
    /** Sends an answer, inside the session when there is one, and says whether it arrived. */
    record(input: Omit<AttemptInput, 'sessionId'>): Promise<boolean> {
      const open = session.current;
      const sent = (open ? open.id : Promise.resolve(null))
        .then((sessionId) => api.recordAttempt({ ...input, sessionId }))
        .then(() => true)
        .catch(() => {
          open?.unsent.push(input);
          return false;
        });
      open?.pending.push(sent);
      return sent;
    },
    /** Ends the session after the answers on their way have arrived. */
    async finish(completed: boolean): Promise<SessionEnd> {
      const open = session.current;
      session.current = null;
      if (!open) return { result: null, status: began.current ? 'failed' : 'not-started' };
      open.completed ||= completed;
      if ((await open.id) === null) askForId(open, activityId, kind);
      const id = await open.id;
      await settleAnswers(open, id);
      let result: SessionResult | null = null;
      try {
        if (id === null) throw new Error('The session could not be opened.');
        result = await api.finishSession(id, {
          minutes: open.clock.minutes(),
          scenesCompleted: scenes.current,
          completed,
        });
      } catch (error) {
        if (!alreadyFinished(error)) {
          if (session.current) open.clock.stop();
          else session.current = open;
          return { result: null, status: 'failed' };
        }
      }
      open.clock.stop();
      refresh(client);
      return { result, status: 'saved' };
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
