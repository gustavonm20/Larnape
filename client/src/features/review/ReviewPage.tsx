/**
 * Ensaios (spaced repetition): today's cards, one at a time. Show the front,
 * think, show the answer, and say how it went. FSRS brings each card back near
 * the day you would forget it. There is no "wrong" here: "De novo" only means
 * the card comes back sooner.
 *
 * The time spent here counts for the day (a "review" study session), so a day
 * with only Ensaios still keeps the streak.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { BAR_FILL, PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { playCue } from '../../lib/audio.ts';
import { api, errorMessage, queryKeys, useActivePerson } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { isTypingTarget } from '../../app/shortcuts.tsx';
import { localDay } from '../../../../shared/domain/calendar.ts';
import { startActiveClock, type ActiveClock } from '../../lib/activeTime.ts';
import type { ReviewRating } from '../../../../shared/domain/review.ts';
import type { QueueCard, ReviewQueue } from '../../../../shared/schemas/review.ts';
import { countdown } from '../../lib/labels.ts';
import { RATINGS, RATING_LABELS, intervalLabel } from './parts.tsx';

type Sitting = { id: Promise<number>; known: number | null; clock: ActiveClock } | null;

/**
 * Closes the open "review" study session, if any, with the minutes spent.
 * When the page is closing, the request goes out with keepalive.
 */
function closeSitting(session: { current: Sitting }, client: QueryClient, closing = false) {
  const open = session.current;
  if (!open) return;
  session.current = null;
  open.clock.stop();
  const finish = {
    minutes: open.clock.minutes(),
    scenesCompleted: 0,
    completed: false,
  };
  if (closing && open.known !== null) {
    void api.finishSession(open.known, finish, true).catch(() => {});
    return;
  }
  void open.id
    .then((id) => api.finishSession(id, finish))
    .then(() => {
      void client.invalidateQueries({ queryKey: queryKeys.progress });
      void client.invalidateQueries({ queryKey: queryKeys.report });
    })
    .catch(() => {});
}

/**
 * Opens a "review" study session at the first answer and closes it when you
 * stop, leave the screen, or close or reload the page.
 */
function useReviewSitting() {
  const client = useQueryClient();
  const session = useRef<Sitting>(null);

  useEffect(() => {
    const onPageHide = () => closeSitting(session, client, true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      closeSitting(session, client);
    };
  }, [client]);

  return {
    start: () => {
      if (session.current) return;
      const sitting = {
        id: api.startSession({ activityId: 'ensaios', kind: 'review' }).then((r) => r.id),
        known: null as number | null,
        clock: startActiveClock(),
      };
      void sitting.id.then((id) => (sitting.known = id)).catch(() => {});
      session.current = sitting;
    },
    finish: () => closeSitting(session, client),
  };
}

function nextDueText(nextDue: string, today: string, t: ReturnType<typeof useI18n>['t']): string {
  const minutes = Math.max(1, Math.round((new Date(nextDue).getTime() - Date.now()) / 60_000));
  if (minutes < 60) return t('O próximo card volta em {n} min.', { n: minutes });
  if (minutes < 12 * 60) {
    return t('O próximo card volta em {n} h.', { n: Math.round(minutes / 60) });
  }
  return t('O próximo card volta {when}.', {
    when: countdown(today, localDay(new Date(nextDue)), t),
  });
}

function Flashcard({
  card,
  revealed,
  onReveal,
  onAnswer,
  busy,
}: {
  card: QueueCard;
  revealed: boolean;
  onReveal: () => void;
  onAnswer: (rating: ReviewRating) => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  const answerHeading = useRef<HTMLHeadingElement>(null);

  // Moving the focus to the answer lets screen readers read it right away.
  useEffect(() => {
    if (revealed) answerHeading.current?.focus();
  }, [revealed]);

  return (
    <div className="space-y-6">
      {/* The card is a small screen: the front in its series color, the answer below it. */}
      <article className="overflow-hidden rounded-[var(--radius-screen)] border border-line bg-surface">
        <div
          className={cn(
            'scanlines flex min-h-40 flex-col justify-between gap-6 px-6 py-6 text-ink sm:min-h-56 sm:gap-8 sm:px-10 sm:py-10',
            BAR_FILL[topicSeries(card.topic)],
          )}
        >
          <p className="flex items-center gap-2 text-sm font-bold">
            <Icon name="cards" size={18} />
            {t(topicLabel(card.topic))}
          </p>
          <p
            aria-label={t('Frente do card')}
            className="font-display text-[clamp(1.5rem,1.05rem+2vw,2.5rem)] leading-[1.15] font-semibold tracking-[-0.02em] break-words whitespace-pre-wrap"
          >
            {card.front}
          </p>
        </div>
        {revealed && (
          <div className="px-6 py-6 sm:px-10 sm:py-8">
            <h2
              ref={answerHeading}
              tabIndex={-1}
              className="font-sans text-sm font-bold tracking-normal text-muted outline-none"
            >
              {t('Resposta')}
            </h2>
            <p className="mt-2 max-w-[60ch] text-xl leading-relaxed break-words whitespace-pre-wrap">
              {card.back}
            </p>
          </div>
        )}
      </article>

      {revealed ? (
        <div className="space-y-3">
          <fieldset>
            <legend className="mb-3 font-bold">{t('Como foi lembrar?')}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {RATINGS.map((rating, index) => (
                <Button
                  key={rating}
                  variant={rating === 'good' ? 'primary' : 'secondary'}
                  className="min-h-16 flex-col gap-0"
                  disabled={busy}
                  onClick={() => onAnswer(rating)}
                  aria-keyshortcuts={String(index + 1)}
                >
                  <span>{t(RATING_LABELS[rating])}</span>
                  <span className="figures text-sm font-normal">
                    {intervalLabel(card.intervals[rating], t)}
                  </span>
                </Button>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-muted">
            {t('Atalhos: 1 De novo, 2 Difícil, 3 Bom, 4 Fácil.')}
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="primary" size="lg" onClick={onReveal} aria-keyshortcuts="Space">
            {t('Mostrar resposta')}
          </Button>
          <p className="text-sm text-muted">{t('Tente lembrar antes de virar. Atalho: Espaço.')}</p>
        </div>
      )}
    </div>
  );
}

export function ReviewPage() {
  usePageTitle('Revisão');
  const { t } = useI18n();
  const person = useActivePerson();
  const client = useQueryClient();
  const review = useQuery({ queryKey: queryKeys.review, queryFn: api.review });
  const sitting = useReviewSitting();
  const [revealed, setRevealed] = useState<number | null>(null);
  const [stopped, setStopped] = useState(false);
  const shownAt = useRef(0); // set when each card appears (effect below)

  const card = review.data?.queue[0] ?? null;
  const isRevealed = card !== null && revealed === card.id;

  // The time to answer starts when a new card appears.
  useEffect(() => {
    shownAt.current = Date.now();
  }, [card?.id]);

  const answer = useMutation({
    mutationFn: ({ id, rating }: { id: number; rating: ReviewRating }) =>
      api.answerCard(id, { rating, durationMs: Math.min(3_600_000, Date.now() - shownAt.current) }),
    onSuccess: (queue: ReviewQueue) => {
      // The same card can come back right away (a short learning step): hide its answer again.
      setRevealed(null);
      shownAt.current = Date.now();
      client.setQueryData(queryKeys.review, queue);
      void client.invalidateQueries({ queryKey: queryKeys.cards });
      void client.invalidateQueries({ queryKey: queryKeys.report });
      if (queue.queue.length === 0) {
        playCue('sceneEnd', person?.settings.sound ?? false);
        sitting.finish();
      }
    },
  });

  const onAnswer = (rating: ReviewRating) => {
    if (!card || answer.isPending) return;
    sitting.start();
    answer.mutate({ id: card.id, rating });
  };

  // Space shows the answer; 1 to 4 answer it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        !card ||
        stopped ||
        isTypingTarget(event.target) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }
      if (!isRevealed && event.key === ' ') {
        if (event.target instanceof HTMLButtonElement) return; // the button handles its own Space
        event.preventDefault();
        setRevealed(card.id);
        return;
      }
      const index = ['1', '2', '3', '4'].indexOf(event.key);
      if (isRevealed && index >= 0) {
        event.preventDefault();
        onAnswer(RATINGS[index]!);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (review.isPending || !person) return <Spinner />;
  if (review.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(review.error, t)}
      </Callout>
    );
  }

  const { counts, nextDue, today } = review.data;

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader
        title={t('Revisão')}
        lead={t(
          'Revisão espaçada: cada card volta perto do dia em que você o esqueceria. Poucos minutos por dia bastam.',
        )}
      >
        <Link to="/ensaios/baralhos" className="inline-flex min-h-11 items-center gap-1 font-bold">
          {t('Baralhos e cards')}
        </Link>
      </PageHeader>

      <p className="figures flex flex-wrap gap-x-5 gap-y-1 text-muted" aria-live="polite">
        <span>
          <strong className="text-text">{counts.due}</strong> {t('para revisar')}
        </span>
        <span>
          <strong className="text-text">{counts.newToday}</strong>{' '}
          {counts.newToday === 1 ? t('novo hoje') : t('novos hoje')}
        </span>
        <span>
          <strong className="text-text">{counts.reviewedToday}</strong>{' '}
          {counts.reviewedToday === 1 ? t('respondido hoje') : t('respondidos hoje')}
        </span>
      </p>

      {answer.isError && (
        <Callout tone="danger" role="alert">
          {errorMessage(answer.error, t)}
        </Callout>
      )}

      {counts.total === 0 ? (
        <Callout title={t('Nenhum card ainda')}>
          <p>
            {t(
              'Adicione um baralho ou crie os seus próprios cards. Depois é só voltar aqui um pouco por dia.',
            )}
          </p>
          <Link to="/ensaios/baralhos" className="mt-2 inline-flex min-h-11 items-center font-bold">
            {t('Escolher baralhos')}
          </Link>
        </Callout>
      ) : card && !stopped ? (
        <section aria-labelledby="card-atual" className="space-y-3">
          <h2 id="card-atual" className="sr-only">
            {t('Card atual')}
          </h2>
          <Flashcard
            key={card.id}
            card={card}
            revealed={isRevealed}
            onReveal={() => setRevealed(card.id)}
            onAnswer={onAnswer}
            busy={answer.isPending}
          />
          <div className={cn('pt-2', counts.reviewedToday === 0 && 'hidden')}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                sitting.finish();
                setStopped(true);
              }}
            >
              {t('Parar por hoje')}
            </Button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="concluido" className="space-y-3">
          <h2 id="concluido" className="text-xl">
            {stopped && card ? t('Por hoje é isso') : t('Revisão do dia concluída')}
          </h2>
          <p className="max-w-[65ch] text-muted">
            {stopped && card
              ? t('Você parou por hoje. Os cards que faltaram ficam esperando, sem pressa.')
              : counts.reviewedToday === 1
                ? t('Você respondeu 1 card hoje.')
                : counts.reviewedToday > 1
                  ? t('Você respondeu {n} cards hoje.', { n: counts.reviewedToday })
                  : t('Nada para revisar agora.')}{' '}
            {!stopped && nextDue ? nextDueText(nextDue, today, t) : ''}
          </p>
          {stopped && card && (
            <Button onClick={() => setStopped(false)}>{t('Continuar revisando')}</Button>
          )}
        </section>
      )}
    </div>
  );
}
