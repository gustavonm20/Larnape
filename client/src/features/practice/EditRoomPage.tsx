/**
 * Sala de edição (review of mistakes, Phase 2.5): every exercise whose latest
 * answer was wrong is a take to redo. A right retake clears it. Each mistake is
 * also a card in the Ensaios, so it comes back on its own schedule.
 * Nothing here is a failure: a take that went wrong is just a take to redo.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { playCue } from '../../lib/audio.ts';
import { api, errorMessage, queryKeys, useActivePerson } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import type { EditRoomItem } from '../../../../shared/schemas/practice.ts';
import { Exercise } from '../player/Exercise.tsx';
import { attemptOf, useStudySession } from '../player/session.ts';
import { topicLabel, topicTone } from '../review/parts.tsx';

export function EditRoomPage() {
  usePageTitle('Sala de edição');
  const { t } = useI18n();
  const query = useQuery({ queryKey: queryKeys.editRoom, queryFn: api.editRoom });
  const [retaking, setRetaking] = useState<EditRoomItem | null>(null);

  if (query.isPending) return <Spinner />;
  if (query.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(query.error, t)}
      </Callout>
    );
  }
  const { pending, fixed } = query.data;

  return (
    <div className="space-y-10">
      <PageHeader
        title={t('Sala de edição')}
        lead={t(
          'Aqui ficam as tomadas para refazer: os exercícios cuja última resposta não deu certo. Cada um também virou um card nos Ensaios.',
        )}
      />
      {retaking ? (
        <Retake item={retaking} onDone={() => setRetaking(null)} />
      ) : pending.length === 0 ? (
        <Callout tone="success" title={t('Nada para refazer')}>
          {fixed > 0
            ? fixed === 1
              ? t('1 tomada já foi refeita.')
              : t('{n} tomadas já foram refeitas.', { n: fixed })
            : t('Quando uma resposta não der certo num episódio, ela aparece aqui.')}
        </Callout>
      ) : (
        <section aria-labelledby="para-refazer" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="para-refazer" className="text-xl">
              {pending.length === 1
                ? t('1 tomada para refazer')
                : t('{n} tomadas para refazer', { n: pending.length })}
            </h2>
            {fixed > 0 && (
              <p className="text-sm text-muted">
                {fixed === 1 ? t('1 já refeita') : t('{n} já refeitas', { n: fixed })}
              </p>
            )}
          </div>
          <ol className="grid gap-2">
            {pending.map((item) => (
              <Strip
                key={item.exercise.id}
                as="li"
                tone={topicTone(item.exercise.topic)}
                title={item.exercise.prompt}
                detail={`${topicLabel(item.exercise.topic, t)} · ${
                  item.wrongs === 1
                    ? t('1 tentativa que não deu certo')
                    : t('{n} tentativas que não deram certo', { n: item.wrongs })
                }`}
                aside={
                  <Button size="sm" icon="refresh" onClick={() => setRetaking(item)}>
                    {t('Refazer')}
                  </Button>
                }
              />
            ))}
          </ol>
        </section>
      )}
      <p className="text-sm text-muted">
        <Link to="/ensaios" className="inline-flex min-h-11 items-center font-bold">
          {t('Ver os cards nos Ensaios')}
        </Link>
      </p>
    </div>
  );
}

/** One retake: the exercise again, with the result and why at the end. */
function Retake({ item, onDone }: { item: EditRoomItem; onDone: () => void }) {
  const { t } = useI18n();
  const person = useActivePerson();
  const client = useQueryClient();
  // Retakes are review: their minutes count for the day, without episode XP.
  const session = useStudySession('sala-de-edicao', 'review');

  return (
    <section aria-label={t('Refazer a tomada')} className="mx-auto max-w-3xl space-y-4">
      <Button size="sm" variant="ghost" icon="arrowLeft" onClick={onDone}>
        {t('Voltar à lista')}
      </Button>
      <Exercise
        exercise={item.exercise}
        position={t('Tomada para refazer')}
        takeFocus
        onAnswered={(result) => {
          session.begin();
          session.record(attemptOf(item.exercise, result, item.activityId, false));
          playCue(result.grade.correct ? 'correct' : 'wrong', person?.settings.sound ?? false);
        }}
        nextLabel={t('Voltar à lista')}
        onNext={() => {
          void session
            .finish(false)
            .then(() => client.invalidateQueries({ queryKey: queryKeys.editRoom }));
          onDone();
        }}
      />
    </section>
  );
}
