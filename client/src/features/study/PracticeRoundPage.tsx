/**
 * A practice round: ten exercises of a topic, or of everything already studied
 * ("mixed"). At the end, what to look at again and another round.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { BAR_FILL } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { SCENES_OF_PRACTICE } from '../../../../shared/domain/lesson.ts';
import type { DeckTopic } from '../../../../shared/schemas/content.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import { ExerciseSet } from '../player/ExerciseSet.tsx';
import { attemptOf, useStudySession, type SessionEnd } from '../player/session.ts';
import { RichText } from './RichText.tsx';
import { topicPath } from './topics.ts';
import { LINK, SCREEN } from './ui.ts';

export function PracticeRoundPage() {
  const { topic = '' } = useParams();
  return <Practice key={topic} topic={topic} />;
}

function Practice({ topic }: { topic: string }) {
  const { t } = useI18n();
  usePageTitle(msg('Treino'));
  const [round, setRound] = useState(0);
  const query = useQuery({
    // A new round is a new question to the server, which mixes again after each answer.
    queryKey: ['practice', topic, round],
    queryFn: () => api.practice(topic as DeckTopic | 'mixed'),
    staleTime: Infinity,
    gcTime: 0,
  });
  const mixed = topic === 'mixed';
  const back = mixed ? '/' : topicPath(topic as DeckTopic);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3">
        <Link to={back} className={LINK.plain}>
          <Icon name="arrowLeft" size={18} />
          {mixed ? t('Ver os temas') : t(topicLabel(topic))}
        </Link>
        <h1 className="text-[clamp(1.5rem,1.1rem+1.6vw,2.2rem)] leading-tight">
          {mixed ? t('Treino misturado') : t('Treino de {topic}', { topic: t(topicLabel(topic)) })}
        </h1>
      </header>
      {query.isPending ? (
        <Spinner />
      ) : query.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(query.error, t)}
        </Callout>
      ) : query.data.exercises.length === 0 ? (
        <div className="space-y-4">
          <p className="max-w-[55ch] text-lg text-muted">
            {mixed
              ? t(
                  'O treino misturado junta exercícios do que você já estudou. Faça uma lição e ele começa a funcionar.',
                )
              : t('Ainda não há exercícios deste tema.')}
          </p>
          <Link to="/" className={LINK.primary}>
            {t('Escolher um tema')}
          </Link>
        </div>
      ) : (
        <Round
          key={round}
          topic={topic}
          first={round === 0}
          exercises={query.data.exercises}
          onAnother={() => setRound(round + 1)}
        />
      )}
    </div>
  );
}

function Round({
  topic,
  first,
  exercises: mix,
  onAnother,
}: {
  topic: string;
  first: boolean;
  exercises: readonly ExerciseView[];
  onAnother: () => void;
}) {
  const { t } = useI18n();
  const session = useStudySession(`treino-${topic}`, 'reinforcement');
  // The server mixes again after each answer: a refetch must not change this round.
  const [exercises] = useState(mix);
  const [results, setResults] = useState<Readonly<Record<string, boolean>>>({});
  const [turn, setTurn] = useState({ n: 0, exercises });
  const [over, setOver] = useState(false);
  const [end, setEnd] = useState<SessionEnd | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (over) heading.current?.focus();
  }, [over]);

  const wrong = exercises.filter((e) => results[e.id] === false);
  const right = exercises.filter((e) => results[e.id] === true).length;
  const total = right + wrong.length;

  async function close() {
    setOver(true);
    // Waits for the answers still on their way: the next mix depends on them.
    if (turn.n === 0) session.setScenes(total > 0 ? SCENES_OF_PRACTICE : 0);
    const closed = await session.finish(turn.n === 0);
    // Redoing the wrong ones adds minutes, not the points of another round.
    session.setScenes(0);
    setEnd((before) => before ?? closed);
  }

  if (!over) {
    return (
      <ExerciseSet
        key={turn.n}
        exercises={turn.exercises}
        takeFocus={!first || turn.n > 0}
        onAnswered={(exercise, result) => {
          session.begin();
          void session.record(attemptOf(exercise, result, null, turn.n === 0));
          setResults((all) => ({ ...all, [exercise.id]: result.grade.correct }));
        }}
        onSkipped={() => {}}
        onDone={() => void close()}
      />
    );
  }

  const xp = end?.result?.xp.reduce((sum, gain) => sum + gain.amount, 0) ?? 0;
  return (
    <div className="space-y-8">
      <div className={cn(SCREEN, BAR_FILL[topicSeries(topic)])}>
        <h2
          ref={heading}
          tabIndex={-1}
          className="text-[clamp(1.9rem,1.2rem+3vw,3.4rem)] leading-[1.05] outline-none"
        >
          {total === 0
            ? t('Treino concluído')
            : t('Você acertou {n} de {total}', { n: right, total })}
        </h2>
        <p className="mt-3 text-lg text-ink-muted">
          {wrong.length > 0
            ? t('Refazer agora os que não deram certo é o que mais ajuda a fixar.')
            : t('Tudo certo nesta rodada.')}
          {xp > 0 && <span className="figures"> {t('+{n} XP', { n: xp })}</span>}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {wrong.length > 0 && (
            <button
              type="button"
              className={LINK.onScreen}
              onClick={() => {
                setTurn({ n: turn.n + 1, exercises: wrong });
                setOver(false);
              }}
            >
              <Icon name="refresh" />
              {t('Refazer só os que errei ({n})', { n: wrong.length })}
            </button>
          )}
          <button
            type="button"
            disabled={!end}
            className={cn(
              wrong.length > 0 ? LINK.onScreenQuiet : LINK.onScreen,
              'disabled:opacity-60',
            )}
            onClick={onAnother}
          >
            {t('Mais uma rodada')}
          </button>
        </div>
      </div>
      {end?.status === 'failed' && (
        <Callout tone="danger" role="alert">
          {t('Este treino não foi guardado. Confira se o Larnape está aberto no computador.')}
        </Callout>
      )}
      {wrong.length > 0 && <LookAgain wrong={wrong} />}
      <Link to="/" className={LINK.plain}>
        {t('Ver os temas')}
      </Link>
    </div>
  );
}

/** The lessons behind the wrong answers: an exercise id starts with the id of its lesson. */
function LookAgain({ wrong }: { wrong: readonly ExerciseView[] }) {
  const { t } = useI18n();
  const topics = [...new Set(wrong.map((e) => e.topic))];
  const pages = useQueries({
    queries: topics.map((topic) => ({
      queryKey: queryKeys.topic(topic),
      queryFn: () => api.topic(topic),
    })),
  });
  const lessons = pages
    .flatMap((page) => page.data?.lessons ?? [])
    .filter((lesson) => wrong.some((e) => e.id.startsWith(`${lesson.id}-`)));
  if (lessons.length === 0) return null;
  return (
    <section aria-labelledby="rever" className="space-y-2">
      <h2 id="rever" className="text-xl">
        {t('Vale rever')}
      </h2>
      <ul>
        {lessons.map((lesson) => (
          <li key={lesson.id}>
            <Link to={`/licao/${lesson.id}`} className={LINK.plain}>
              <RichText text={lesson.title} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
