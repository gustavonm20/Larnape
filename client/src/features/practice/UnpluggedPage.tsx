/**
 * Sessão desplugada (Phase 2.5): once a week, on the day set in Configurações,
 * a set of exercises without AI, without hints and without materials (briefing
 * §4.5): the thermometer of what really stuck. Nothing is graded on screen until
 * the end. Its answers are marked "unplugged", and finishing it gives the
 * unplugged XP. Mistakes still go to Refazer erros.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { playCue } from '../../lib/audio.ts';
import { api, errorMessage, queryKeys, useActivePerson } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { cn } from '../../lib/cn.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import { Exercise } from '../player/Exercise.tsx';
import { RichText } from '../study/RichText.tsx';
import { attemptOf, useStudySession, type SessionEnd } from '../player/session.ts';

export function UnpluggedPage() {
  usePageTitle('Sessão desplugada');
  const { t } = useI18n();
  const query = useQuery({ queryKey: queryKeys.unplugged, queryFn: api.unplugged });

  if (query.isPending) return <Spinner />;
  if (query.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(query.error, t)}
      </Callout>
    );
  }
  return <Unplugged key={query.data.day} exercises={query.data.exercises} />;
}

function Unplugged({ exercises: today }: { exercises: ExerciseView[] }) {
  // The set depends on what was answered: a refetch must not change it half-way.
  const [exercises] = useState(today);
  const { t } = useI18n();
  const person = useActivePerson();
  const sound = person?.settings.sound ?? false;
  const session = useStudySession('desplugada', 'unplugged');
  const [started, setStarted] = useState(false);
  const [results, setResults] = useState<Array<{ exercise: ExerciseView; correct: boolean }>>([]);
  const [end, setEnd] = useState<SessionEnd | null>(null);

  const current = started && !end ? exercises[results.length] : undefined;

  async function close(completed: boolean) {
    const ended = await session.finish(completed);
    setEnd(ended);
    if (ended.status === 'saved' && completed) playCue('finale', sound);
  }

  if (end) {
    const right = results.filter((r) => r.correct).length;
    const xp = end.result?.xp.reduce((sum, gain) => sum + gain.amount, 0) ?? 0;
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="text-sm text-subtle">{t('Sessão desplugada')}</p>
        <h1 className="font-display text-3xl font-bold">
          {t('{n} de {total} sem ajuda', { n: right, total: results.length })}
        </h1>
        {end.status === 'failed' && (
          <Callout tone="danger" role="alert">
            {t(
              'Não foi possível salvar o fim da sessão no servidor local. Confira se o Larnape está rodando. As respostas que já chegaram continuam guardadas.',
            )}
          </Callout>
        )}
        {end.result && <p className="figures text-lg">{t('+{n} XP', { n: xp })}</p>}
        <ol className="grid gap-2">
          {results.map(({ exercise, correct }) => (
            <li
              key={exercise.id}
              className={cn(
                'flex gap-3 rounded-[var(--radius-row)] border bg-surface p-3',
                correct ? 'border-success' : 'border-line',
              )}
            >
              <Icon
                name={correct ? 'check' : 'refresh'}
                className={cn('mt-0.5 shrink-0', correct ? 'text-success' : 'text-subtle')}
              />
              <span>
                <span className="sr-only">{correct ? t('certa:') : t('para refazer:')} </span>
                <RichText text={exercise.prompt} />
              </span>
            </li>
          ))}
        </ol>
        <p className="text-muted">
          {right === results.length
            ? t('Tudo certo sem ajuda. Isso é o que ficou de verdade.')
            : t(
                'Os que não deram certo estão em Refazer erros, com a resposta e o porquê, e viraram cards na Revisão.',
              )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/sala-de-edicao"
            className="inline-flex min-h-12 items-center rounded-full bg-accent px-5 font-bold text-on-accent no-underline hover:bg-accent-hover"
          >
            {t('Refazer erros')}
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-12 items-center rounded-full border border-line-strong px-5 font-bold text-text no-underline hover:border-text"
          >
            {t('Ver os temas')}
          </Link>
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <PageHeader
          title={t('Sessão desplugada')}
          lead={t(
            'O termômetro do que ficou de verdade: exercícios do que você já viu, sem IA, sem dicas e sem consulta.',
          )}
        />
        {exercises.length === 0 ? (
          <Callout title={t('Ainda não há exercícios para a desplugada')}>
            {t('Ela usa o que você já estudou. Faça uma lição primeiro.')}
          </Callout>
        ) : (
          <>
            <ul className="space-y-2 text-lg">
              {[
                t('{n} exercícios, um de cada vez.', { n: exercises.length }),
                t('Feche o que puder ajudar: IA, buscador, anotações.'),
                t('Nada é corrigido na hora. O resultado aparece no fim.'),
              ].map((line) => (
                <li key={line} className="flex gap-3">
                  <Icon name="check" className="mt-1 shrink-0 text-success" />
                  {line}
                </li>
              ))}
            </ul>
            <Button
              variant="primary"
              size="lg"
              icon="play"
              onClick={() => {
                session.begin();
                setStarted(true);
              }}
            >
              {t('Começar a desplugada')}
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-subtle">{t('Sessão desplugada')}</p>
        <Button size="sm" variant="ghost" icon="close" onClick={() => void close(false)}>
          {t('Parar aqui')}
        </Button>
      </header>
      {current && (
        <Exercise
          key={current.id}
          exercise={current}
          position={t('Exercício {n} de {total}', {
            n: results.length + 1,
            total: exercises.length,
          })}
          takeFocus={results.length > 0}
          reveal={false}
          askAi={false}
          onAnswered={(result) => {
            void session.record(attemptOf(current, { ...result, aiUse: 'none' }, null));
            const done = [...results, { exercise: current, correct: result.grade.correct }];
            setResults(done);
            if (done.length === exercises.length) void close(true);
          }}
          onNext={() => {}}
          nextLabel={t('Próximo exercício')}
        />
      )}
    </div>
  );
}
