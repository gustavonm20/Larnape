/**
 * Nivelamento (placement test, Phase 2.5): 5 to 8 questions per fundamental,
 * the next one harder after a right answer and easier after a wrong one
 * (shared/domain/placement.ts). Nothing is shown about each answer until the
 * end: it measures, it does not teach. The result suggests a starting point and
 * the episodes that may be skipped; the person decides.
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import {
  PLACEMENT_MAX,
  nextPlacementItem,
  type PlacementStep,
} from '../../../../shared/domain/placement.ts';
import type { DeckTopic } from '../../../../shared/schemas/content.ts';
import type { ExerciseView } from '../../../../shared/schemas/episode.ts';
import type { PlacementOutcome } from '../../../../shared/schemas/practice.ts';
import { Exercise } from '../player/Exercise.tsx';
import { attemptOf, useStudySession } from '../player/session.ts';
import { topicLabel, topicTone } from '../review/parts.tsx';

/** What each level means, in plain words. */
const LEVEL_WORDS = [
  msg('Começando do zero: o melhor é seguir os episódios desde o primeiro.'),
  msg('O básico do básico já está aí.'),
  msg('Você já se vira no básico.'),
  msg('Base sólida: dá para pular o que é introdutório.'),
  msg('Bem à frente: os episódios iniciais vão parecer revisão.'),
  msg('Domínio alto neste fundamento.'),
];

export function PlacementPage() {
  const { topic } = useParams();
  return topic ? <PlacementRun topic={topic as DeckTopic} /> : <PlacementList />;
}

function PlacementList() {
  usePageTitle('Nivelamento');
  const { t, date } = useI18n();
  const query = useQuery({ queryKey: queryKeys.placement, queryFn: api.placementTopics });

  if (query.isPending) return <Spinner />;
  if (query.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(query.error, t)}
      </Callout>
    );
  }
  return (
    <div className="space-y-10">
      <PageHeader
        title={t('Nivelamento')}
        lead={t(
          'Um teste curto por fundamento, de 5 a 8 questões, que fica mais difícil quando você acerta e mais fácil quando erra. Ele mostra por onde começar e o que você pode pular.',
        )}
      />
      {query.data.length === 0 ? (
        <Callout title={t('Ainda não há nivelamento para os seus temas')}>
          {t('Os bancos de questões chegam com o conteúdo da Fase 3.')}
        </Callout>
      ) : (
        <ol className="grid gap-2">
          {query.data.map((item) => (
            <Strip
              key={item.topic}
              as="li"
              tone={topicTone(item.topic)}
              title={topicLabel(item.topic, t)}
              detail={
                item.last
                  ? t('Último resultado: nível {level} de 5, em {day}.', {
                      level: item.last.level,
                      day: date(item.last.day),
                    })
                  : t('Ainda não feito')
              }
              aside={
                <Link
                  to={`/nivelamento/${item.topic}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 font-bold text-text no-underline hover:border-text"
                >
                  {item.last ? t('Refazer') : t('Fazer')}
                </Link>
              }
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function PlacementRun({ topic }: { topic: DeckTopic }) {
  const { t } = useI18n();
  usePageTitle('Nivelamento');
  const query = useQuery({
    queryKey: queryKeys.placementBank(topic),
    queryFn: () => api.placementBank(topic),
  });

  if (query.isPending) return <Spinner />;
  if (query.isLoadingError) {
    return (
      <div className="space-y-4">
        <Callout tone="danger" role="alert">
          {errorMessage(query.error, t)}
        </Callout>
        <Link to="/nivelamento" className="inline-flex min-h-11 items-center font-bold">
          {t('Voltar ao nivelamento')}
        </Link>
      </div>
    );
  }
  return <Test key={topic} topic={topic} bank={query.data.bank} />;
}

function Test({ topic, bank }: { topic: DeckTopic; bank: ExerciseView[] }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const session = useStudySession(`nivelamento-${topic}`, 'placement');
  const [steps, setSteps] = useState<PlacementStep[]>([]);
  const [started, setStarted] = useState(false);
  const save = useMutation({
    mutationFn: (done: PlacementStep[]) =>
      api.savePlacement(topic, { steps: done.map(({ id, correct }) => ({ id, correct })) }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.placement }),
  });

  const next = started && !save.isSuccess ? nextPlacementItem(bank, steps) : null;
  const exercise = next ? bank.find((e) => e.id === next.id) : undefined;

  function answered(item: ExerciseView, correct: boolean) {
    const done = [...steps, { id: item.id, difficulty: item.difficulty, correct }];
    setSteps(done);
    if (!nextPlacementItem(bank, done)) {
      void session.finish(true);
      save.mutate(done);
    }
  }

  if (save.isSuccess) return <Outcome outcome={save.data} />;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-subtle">{t('Nivelamento')}</p>
        <h1 className="font-display text-[clamp(1.8rem,1.2rem+2vw,2.6rem)] leading-tight font-bold">
          {topicLabel(topic, t)}
        </h1>
      </header>
      {!started ? (
        <div className="space-y-5">
          <p className="text-lg">
            {t(
              'De 5 a 8 questões. Responda sem consultar nada e sem IA: o resultado só serve se mostrar o que você sabe hoje. Nada é corrigido na hora; você vê o resultado no fim.',
            )}
          </p>
          <Button
            variant="primary"
            size="lg"
            icon="play"
            onClick={() => {
              session.begin();
              setStarted(true);
            }}
          >
            {t('Começar o nivelamento')}
          </Button>
        </div>
      ) : save.isPending ? (
        <Spinner label={t('Calculando o seu nível…')} />
      ) : save.isError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(save.error, t)}
        </Callout>
      ) : exercise ? (
        <Exercise
          key={exercise.id}
          exercise={exercise}
          position={t('Questão {n} de até {max}', { n: steps.length + 1, max: PLACEMENT_MAX })}
          takeFocus={steps.length > 0}
          reveal={false}
          askAi={false}
          onAnswered={(result) => {
            session.record(attemptOf(exercise, { ...result, aiUse: 'none' }, null));
            answered(exercise, result.grade.correct);
          }}
          onNext={() => {}}
          nextLabel={t('Próxima questão')}
        />
      ) : null}
    </div>
  );
}

function Outcome({ outcome }: { outcome: PlacementOutcome }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const skip = useMutation({
    mutationFn: async () => {
      for (const episode of outcome.skippable) await api.skipActivity(episode.id);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.episodes });
      void client.invalidateQueries({ queryKey: queryKeys.activities });
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="text-sm text-subtle">
        {t('Nivelamento')} · {topicLabel(outcome.topic, t)}
      </p>
      <h1 className="font-display text-3xl font-bold">
        {t('Nível {level} de 5', { level: outcome.level })}
      </h1>
      <p className="text-lg">{t(LEVEL_WORDS[outcome.level] ?? LEVEL_WORDS[0]!)}</p>
      <p className="text-muted">
        {t(
          'Você acertou {n} de {total}. É uma sugestão do app: o seu domínio continua mudando com o que você estuda.',
          {
            n: outcome.correct,
            total: outcome.total,
          },
        )}
      </p>
      {outcome.skippable.length > 0 && (
        <section aria-labelledby="pular" className="space-y-3">
          <h2 id="pular" className="text-xl">
            {t('Episódios que você pode pular')}
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            {outcome.skippable.map((episode) => (
              <li key={episode.id}>{episode.title}</li>
            ))}
          </ul>
          {skip.isSuccess ? (
            <Callout tone="success" role="status">
              {t('Pronto: eles contam como feitos, e o que vem depois já abriu.')}
            </Callout>
          ) : (
            <Button onClick={() => skip.mutate()} disabled={skip.isPending}>
              {t('Pular estes episódios')}
            </Button>
          )}
        </section>
      )}
      <div className="flex flex-wrap gap-2">
        <Link
          to="/nivelamento"
          className="inline-flex min-h-12 items-center rounded-full bg-accent px-5 font-bold text-on-accent no-underline hover:bg-accent-hover"
        >
          {t('Voltar ao nivelamento')}
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-12 items-center rounded-full border border-line-strong px-5 font-bold text-text no-underline hover:border-text"
        >
          {t('Voltar ao Início')}
        </Link>
      </div>
    </div>
  );
}
