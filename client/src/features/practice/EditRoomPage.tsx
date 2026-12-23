/**
 * Refazer erros (Phase 2.5): every exercise whose latest answer was wrong. A right
 * answer takes it off the list. Each mistake is also a card in the Revisão, so it
 * comes back on its own schedule.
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
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import type { EditRoomItem } from '../../../../shared/schemas/practice.ts';
import { Exercise } from '../player/Exercise.tsx';
import { attemptOf, useStudySession } from '../player/session.ts';
import { RichText } from '../study/RichText.tsx';

export function EditRoomPage() {
  usePageTitle('Refazer erros');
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
        title={t('Refazer erros')}
        lead={t(
          'Os exercícios que ainda não deram certo. Acertou, ele sai da lista. Cada um também virou um card na Revisão.',
        )}
      />
      {retaking ? (
        <Retake item={retaking} onDone={() => setRetaking(null)} />
      ) : pending.length === 0 ? (
        <Callout tone="success" title={t('Nada para refazer')}>
          {fixed > 0
            ? fixed === 1
              ? t('Você já refez 1 exercício.')
              : t('Você já refez {n} exercícios.', { n: fixed })
            : t('Quando uma resposta não der certo, o exercício aparece aqui.')}
        </Callout>
      ) : (
        <section aria-labelledby="para-refazer" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="para-refazer" className="text-xl">
              {pending.length === 1
                ? t('1 exercício para refazer')
                : t('{n} exercícios para refazer', { n: pending.length })}
            </h2>
            {fixed > 0 && (
              <p className="text-sm text-muted">
                {fixed === 1 ? t('1 já refeito') : t('{n} já refeitos', { n: fixed })}
              </p>
            )}
          </div>
          <ol className="grid gap-2">
            {pending.map((item) => (
              <Strip
                key={item.exercise.id}
                as="li"
                tone={topicSeries(item.exercise.topic)}
                title={<RichText text={item.exercise.prompt} />}
                detail={`${t(topicLabel(item.exercise.topic))}, ${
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
          {t('Ver os cards na Revisão')}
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
  // Redoing is review: its minutes count for the day, without the XP of a lesson.
  const session = useStudySession('sala-de-edicao', 'review');

  return (
    <section aria-label={t('Refazer o exercício')} className="mx-auto max-w-3xl space-y-4">
      <Button size="sm" variant="ghost" icon="arrowLeft" onClick={onDone}>
        {t('Voltar à lista')}
      </Button>
      <Exercise
        exercise={item.exercise}
        position={t('Exercício para refazer')}
        takeFocus
        onAnswered={(result) => {
          session.begin();
          void session.record(attemptOf(item.exercise, result, item.activityId, false));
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
