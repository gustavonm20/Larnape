/**
 * The report of the day (docs/adr/0023), at the end of the main screens of both
 * modes: what was learned, or what was done at work. It is computed from what the
 * app already knows, so there is nothing to fill in. Another day can be opened, and
 * the whole thing can be copied as text.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Callout } from '../../components/ui/Card.tsx';
import { Icon, type IconName } from '../../components/ui/Icon.tsx';
import { BAR_FILL } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys, useAppState } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { RichText } from '../study/RichText.tsx';
import { addDays } from '../../../../shared/domain/calendar.ts';
import type { DayReport as Report } from '../../../../shared/schemas/report.ts';
import { reportText, studyIsEmpty, workIsEmpty } from './reportText.ts';

export type ReportMode = 'study' | 'work';

/** A ticket or a note that changed on this screen changes the report under it. */
function useFreshWork(mode: ReportMode) {
  const client = useQueryClient();
  const options = { enabled: mode === 'work' };
  const notes = useQuery({ queryKey: queryKeys.workNotes, queryFn: api.workNotes, ...options });
  const tickets = useQuery({ queryKey: queryKeys.tickets, queryFn: api.tickets, ...options });
  const stamp = notes.dataUpdatedAt + tickets.dataUpdatedAt;
  useEffect(() => {
    void client.invalidateQueries({ queryKey: queryKeys.report });
  }, [client, stamp]);
}

export function DayReport({ mode }: { mode: ReportMode }) {
  const { t, date } = useI18n();
  const today = useAppState().data?.today ?? '';
  /** null is today, whatever day today is. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const day = chosen ?? today;
  useFreshWork(mode);
  const query = useQuery({
    queryKey: queryKeys.reportOf(chosen),
    queryFn: () => api.report(chosen ?? undefined),
    staleTime: 0,
    // Another day keeps the old one on screen while it loads, so the page does not jump.
    placeholderData: (previous) => previous,
  });

  function goTo(next: string) {
    setCopied(null);
    setChosen(next >= today ? null : next);
  }

  const report = query.data;
  const empty = report && (mode === 'study' ? studyIsEmpty(report) : workIsEmpty(report));
  const title =
    chosen === null
      ? t('Seu dia até agora')
      : chosen === addDays(today, -1)
        ? t('Seu dia ontem')
        : t('Seu dia em {date}', { date: date(day, 'short') });

  return (
    <section
      aria-labelledby="relatorio-do-dia"
      className="mt-14 space-y-5 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="relatorio-do-dia" aria-live="polite" className="text-xl">
          {title}
        </h2>
        <div className="flex items-center gap-1">
          <IconButton
            icon="arrowLeft"
            label={t('Dia anterior')}
            onClick={() => goTo(addDays(day, -1))}
          />
          <IconButton
            icon="arrowRight"
            label={t('Dia seguinte')}
            disabled={chosen === null}
            onClick={() => goTo(addDays(day, 1))}
          />
          {report && !empty && (
            <Button
              size="sm"
              variant="ghost"
              icon="copy"
              onClick={() =>
                // Without permission (or without HTTPS) there is no clipboard: say so.
                void Promise.resolve()
                  .then(() => navigator.clipboard.writeText(reportText(report, mode, { t, date })))
                  .then(
                    () => setCopied('ok'),
                    () => setCopied('failed'),
                  )
              }
            >
              {t('Copiar')}
            </Button>
          )}
        </div>
      </div>
      <p role="status" className={cn('text-sm text-muted', !copied && 'sr-only')}>
        {copied === 'ok' && t('Relatório copiado.')}
        {copied === 'failed' && t('O navegador não deixou copiar. Selecione o texto e copie.')}
      </p>

      {query.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(query.error, t)}
        </Callout>
      ) : !report ? null : empty ? (
        <p className="max-w-[60ch] text-muted">
          {chosen !== null
            ? t('Nada registrado neste dia.')
            : mode === 'study'
              ? t(
                  'Quando você estudar uma lição ou fizer exercícios, o resumo do dia aparece aqui.',
                )
              : t(
                  'Quando você criar um chamado ou guardar uma anotação, o resumo do dia aparece aqui.',
                )}
        </p>
      ) : mode === 'study' ? (
        <StudyDay report={report} />
      ) : (
        <WorkDay report={report} />
      )}
    </section>
  );
}

function Numbers({ items }: { items: Array<{ label: string; value: number; of?: string }> }) {
  return (
    <dl className="grid grid-cols-3 gap-2 sm:max-w-xl">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm leading-snug text-muted">{item.label}</dt>
          <dd className="figures whitespace-nowrap">
            <span className="font-display text-2xl font-bold">{item.value}</span>
            {item.of && <span className="text-muted"> {item.of}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="font-bold">{title}</h3>
      {children}
    </div>
  );
}

function StudyDay({ report: { study } }: { report: Report }) {
  const { t } = useI18n();
  const { right, total } = study.exercises;
  return (
    <div className="space-y-6">
      <Numbers
        items={[
          { label: t('minutos de estudo'), value: study.minutes },
          { label: t('exercícios certos'), value: right, of: t('de {total}', { total }) },
          { label: t('cards revisados'), value: study.cardsReviewed },
        ]}
      />
      {study.lessons.length > 0 && (
        <Group title={t('O que você aprendeu')}>
          <ul className="space-y-4">
            {study.lessons.map((lesson) => (
              <li key={lesson.id} className="flex gap-3">
                <span
                  aria-hidden
                  className={cn('w-1.5 shrink-0 rounded-full', BAR_FILL[topicSeries(lesson.topic)])}
                />
                <div className="min-w-0">
                  <Link
                    to={`/licao/${lesson.id}`}
                    className="inline-flex min-h-11 items-center font-bold"
                  >
                    {lesson.title}
                  </Link>
                  <p className="text-sm text-muted">{t(topicLabel(lesson.topic))}</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {lesson.takeaways.map((line) => (
                      <li key={line}>
                        <RichText text={line} />
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </Group>
      )}
      {study.started.length > 0 && (
        <Group title={t('Em andamento')}>
          <ItemLinks
            items={study.started.map((l) => ({ to: `/licao/${l.id}`, text: l.title }))}
            icon="play"
          />
        </Group>
      )}
      {study.exercises.byTopic.length > 0 && (
        <Group title={t('Exercícios por tema')}>
          <ul className="space-y-1">
            {study.exercises.byTopic.map((item) => (
              <li key={item.topic} className="flex flex-wrap justify-between gap-x-4 sm:max-w-xl">
                <span>{t(topicLabel(item.topic))}</span>
                <span className="figures text-muted">
                  {t('{right} de {total}', { right: item.right, total: item.total })}
                </span>
              </li>
            ))}
          </ul>
        </Group>
      )}
    </div>
  );
}

function ItemLinks({
  items,
  icon,
}: {
  items: Array<{ to: string; text: string; detail?: string }>;
  icon: IconName;
}) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.to}>
          <Link
            to={item.to}
            className="flex min-h-11 items-center gap-2.5 text-text no-underline hover:underline"
          >
            <Icon name={icon} size={18} className="shrink-0 text-muted" />
            <span className="min-w-0">
              {item.text}
              {item.detail && <span className="text-muted"> · {item.detail}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function WorkDay({ report: { work } }: { report: Report }) {
  const { t } = useI18n();
  const tickets = (list: Array<{ id: number; title: string; room: string }>) =>
    list.map((ticket) => ({
      to: `/trabalho/chamados/${ticket.id}`,
      text: ticket.title,
      detail: ticket.room,
    }));
  return (
    <div className="space-y-6">
      <Numbers
        items={[
          { label: t('chamados criados'), value: work.created.length },
          { label: t('chamados resolvidos'), value: work.resolved.length },
          { label: t('anotações'), value: work.notes.length },
        ]}
      />
      {work.resolved.length > 0 && (
        <Group title={t('Chamados resolvidos')}>
          <ItemLinks items={tickets(work.resolved)} icon="check" />
        </Group>
      )}
      {work.created.length > 0 && (
        <Group title={t('Chamados criados')}>
          <ItemLinks items={tickets(work.created)} icon="ticket" />
        </Group>
      )}
      {work.updated.length > 0 && (
        <Group title={t('Chamados com novidade')}>
          <ItemLinks items={tickets(work.updated)} icon="edit" />
        </Group>
      )}
      {work.notes.length > 0 && (
        <Group title={t('Anotações')}>
          <ItemLinks
            items={work.notes.map((note) => ({
              to: `/trabalho/anotacoes/${note.id}`,
              text: note.title || t('Anotação sem título'),
            }))}
            icon="note"
          />
        </Group>
      )}
    </div>
  );
}
