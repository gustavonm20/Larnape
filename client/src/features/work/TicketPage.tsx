/**
 * One ticket (idea §5): every field, the priority from impact × urgency, the
 * status, the history of changes and comments, the link back to the note it
 * came from, and the clean text to paste into the company's system.
 */
import { useId, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Card, Spinner } from '../../components/ui/Card.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak } from '../../components/ui/Strip.tsx';
import { useI18n, msg } from '../../i18n/index.tsx';
import { Conflicts, LeaveGuard } from './DraftGuards.tsx';
import { useDraft } from './useDraft.ts';
import { errorMessage } from '../../lib/api.ts';
import { APP_TIME_ZONE } from '../../../../shared/domain/calendar.ts';
import { WAITING_STATUSES, ticketPriority } from '../../../../shared/domain/work.ts';
import {
  TICKET_STATUSES,
  TICKET_TYPES,
  type ImpactLevel,
  type TicketEvent,
  type TicketPatch,
  type TicketStatus,
  type TicketType,
  type TicketView,
} from '../../../../shared/schemas/work.ts';
import { noteTitle, useCommentTicket, usePatchTicket, useTicket, useWorkNotes } from './hooks.ts';
import { IMPACT_LABELS, STATUS_LABELS, TYPE_LABELS, URGENCY_LABELS } from './labels.ts';
import {
  LEVELS,
  PriorityBadge,
  SensitiveHints,
  StatusBadge,
  useCategorySuggestions,
  useWorkTitle,
} from './parts.tsx';
import { ticketText } from './ticketText.ts';

const FIELD_LABELS: Record<string, string> = {
  title: msg('título'),
  description: msg('descrição'),
  type: msg('tipo'),
  requester: msg('solicitante'),
  category: msg('categoria'),
  impact: msg('impacto'),
  urgency: msg('urgência'),
  steps: msg('passos'),
  tried: msg('o que já foi tentado'),
  solution: msg('solução'),
  cause: msg('causa'),
  minutes: msg('tempo gasto'),
  status: msg('status'),
};

interface Draft {
  title: string;
  description: string;
  type: TicketType;
  requester: string;
  category: string;
  impact: ImpactLevel;
  urgency: ImpactLevel;
  steps: string;
  tried: string;
  solution: string;
  cause: string;
  minutes: string;
}

function draftOf(ticket: TicketView): Draft {
  return {
    title: ticket.title,
    description: ticket.description,
    type: ticket.type,
    requester: ticket.requester,
    category: ticket.category,
    impact: ticket.impact,
    urgency: ticket.urgency,
    steps: ticket.steps,
    tried: ticket.tried,
    solution: ticket.solution,
    cause: ticket.cause,
    minutes: ticket.minutes === null ? '' : String(ticket.minutes),
  };
}

/** What a field of the form is worth to the server. */
function valueOf(key: keyof Draft, value: string | number): string | number | null {
  if (key !== 'minutes') return typeof value === 'string' ? value.trim() : value;
  const minutes = String(value).trim();
  return minutes === '' ? null : Math.max(0, Math.round(Number(minutes) || 0));
}

const sameValue = (key: keyof Draft, a: string | number, b: string | number) =>
  valueOf(key, a) === valueOf(key, b);

/** Only what changed, so the history lists the right fields. */
const valuesOf = (draft: Draft, keys: Array<keyof Draft>) =>
  Object.fromEntries(keys.map((key) => [key, valueOf(key, draft[key])])) as TicketPatch;

const FIELD_NAMES: Record<keyof Draft, string> = {
  title: msg('Título'),
  description: msg('Descrição'),
  type: msg('Tipo'),
  requester: msg('Solicitante'),
  category: msg('Categoria'),
  impact: msg('Impacto'),
  urgency: msg('Urgência'),
  steps: msg('Passos para reproduzir'),
  tried: msg('O que já foi tentado'),
  solution: msg('Solução'),
  cause: msg('Causa'),
  minutes: msg('Tempo gasto (minutos)'),
};

export function TicketPage() {
  useWorkTitle('Chamados');
  const { t } = useI18n();
  const id = Number(useParams().id);
  const ticket = useTicket(id);

  if (!Number.isInteger(id) || id <= 0) {
    return <Callout tone="danger">{t('Chamado não encontrado.')}</Callout>;
  }
  if (ticket.isPending) return <Spinner />;
  if (ticket.isLoadingError) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Callout tone="danger" role="alert">
          {errorMessage(ticket.error, t)}
        </Callout>
      </div>
    );
  }
  return <TicketDetail key={ticket.data.id} ticket={ticket.data} />;
}

function BackLink() {
  const { t } = useI18n();
  return (
    <Link to="/trabalho/chamados" className="inline-flex min-h-11 items-center gap-2 font-bold">
      <Icon name="arrowLeft" />
      {t('Chamados')}
    </Link>
  );
}

function TicketDetail({ ticket }: { ticket: TicketView }) {
  const { t } = useI18n();
  const patch = usePatchTicket(ticket.id);
  const status = usePatchTicket(ticket.id);
  const categories = useCategorySuggestions();
  const listId = useId();
  const form = useDraft(draftOf(ticket), sameValue);
  const { draft } = form;
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const priority = ticketPriority(draft.impact, draft.urgency);
  const waiting = WAITING_STATUSES.includes(ticket.status);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    form.set({ [key]: value });
    setNotice(null);
  };

  function save(event: FormEvent) {
    event.preventDefault();
    if (draft.title.trim() === '') {
      setError(t('Escreva um título para o chamado.'));
      return;
    }
    setError(null);
    if (form.changed.length === 0) {
      setNotice(t('Nada mudou desde a última vez que você salvou.'));
      return;
    }
    form.markSent();
    const { status: _status, base: _base, ...base } = valuesOf(form.base, form.changed);
    patch.mutate(
      { ...valuesOf(draft, form.changed), base },
      { onSuccess: () => setNotice(t('Chamado salvo.')) },
    );
  }

  /** The other device's value, in the words of the form. */
  function otherText(key: keyof Draft): string {
    const value = form.conflicts[key];
    if (key === 'type') return t(TYPE_LABELS[value as TicketType]);
    if (key === 'impact') return t(IMPACT_LABELS[value as ImpactLevel]);
    if (key === 'urgency') return t(URGENCY_LABELS[value as ImpactLevel]);
    return String(value ?? '');
  }

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <BackLink />
        <p className="text-sm text-muted">{t('Chamado {id}', { id: ticket.id })}</p>
        <h1 className="text-3xl break-words sm:text-4xl">{ticket.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <PriorityBadge priority={ticket.priority} />
          <StatusBadge label={t(STATUS_LABELS[ticket.status])} waiting={waiting} />
          {ticket.category && <span className="text-sm text-muted">{t(ticket.category)}</span>}
        </div>
      </header>

      <section aria-labelledby="status" className="space-y-3">
        <DayBreak as="h2" id="status">
          {t('Status')}
        </DayBreak>
        <SelectField
          label={t('Status do chamado')}
          value={ticket.status}
          disabled={status.isPending}
          options={TICKET_STATUSES.map((value) => ({ value, label: t(STATUS_LABELS[value]) }))}
          onChange={(e) => status.mutate({ status: e.target.value as TicketStatus })}
          className="max-w-sm"
        />
        {status.isError && (
          <p role="alert" className="text-sm font-bold text-danger">
            {errorMessage(status.error, t)}
          </p>
        )}
      </section>

      <form onSubmit={save} className="space-y-5" noValidate aria-labelledby="campos">
        <DayBreak as="h2" id="campos">
          {t('Campos')}
        </DayBreak>
        <LeaveGuard dirty={form.changed.length > 0} />
        <Conflicts
          items={(Object.keys(form.conflicts) as Array<keyof Draft>).map((key) => ({
            key,
            label: t(FIELD_NAMES[key]),
            other: otherText(key),
          }))}
          onTake={(key) => form.takeOther(key as keyof Draft)}
        />
        <TextField
          label={t('Título')}
          value={draft.title}
          maxLength={200}
          error={error ?? undefined}
          onChange={(e) => set('title', e.target.value)}
        />
        <div>
          <TextAreaField
            label={t('Descrição')}
            rows={5}
            value={draft.description}
            maxLength={10_000}
            onChange={(e) => set('description', e.target.value)}
          />
          <SensitiveHints text={draft.description} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label={t('Tipo')}
            value={draft.type}
            options={TICKET_TYPES.map((value) => ({ value, label: t(TYPE_LABELS[value]) }))}
            onChange={(e) => set('type', e.target.value as TicketType)}
          />
          <TextField
            label={t('Solicitante')}
            optional
            value={draft.requester}
            maxLength={120}
            hint={t('Só o que o trabalho precisa: um nome ou o setor.')}
            onChange={(e) => set('requester', e.target.value)}
          />
        </div>
        <TextField
          label={t('Categoria')}
          optional
          list={listId}
          value={draft.category}
          maxLength={60}
          hint={t('Sugestões conforme a área do seu trabalho. Escreva outra se precisar.')}
          onChange={(e) => set('category', e.target.value)}
        />
        <datalist id={listId}>
          {categories.map((c) => (
            <option key={c} value={t(c)} />
          ))}
        </datalist>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label={t('Impacto')}
            value={draft.impact}
            options={LEVELS.map((value) => ({ value, label: t(IMPACT_LABELS[value]) }))}
            onChange={(e) => set('impact', Number(e.target.value) as ImpactLevel)}
          />
          <SelectField
            label={t('Urgência')}
            value={draft.urgency}
            options={LEVELS.map((value) => ({ value, label: t(URGENCY_LABELS[value]) }))}
            onChange={(e) => set('urgency', Number(e.target.value) as ImpactLevel)}
          />
        </div>
        <p aria-live="polite" className="text-sm text-muted">
          <PriorityBadge priority={priority} />{' '}
          {t('(impacto × urgência, a matriz usada em service desk)')}
        </p>
        <TextAreaField
          label={t('Passos para reproduzir')}
          optional
          value={draft.steps}
          maxLength={10_000}
          onChange={(e) => set('steps', e.target.value)}
        />
        <TextAreaField
          label={t('O que já foi tentado')}
          optional
          value={draft.tried}
          maxLength={10_000}
          onChange={(e) => set('tried', e.target.value)}
        />
        <TextAreaField
          label={t('Solução')}
          optional
          value={draft.solution}
          maxLength={10_000}
          onChange={(e) => set('solution', e.target.value)}
        />
        <TextField
          label={t('Causa')}
          optional
          value={draft.cause}
          maxLength={2_000}
          onChange={(e) => set('cause', e.target.value)}
        />
        <TextField
          label={t('Tempo gasto (minutos)')}
          optional
          type="number"
          inputMode="numeric"
          min={0}
          value={draft.minutes}
          onChange={(e) => set('minutes', e.target.value)}
          className="max-w-xs"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" icon="check" disabled={patch.isPending}>
            {t('Salvar o chamado')}
          </Button>
          <p role="status" className="text-sm font-bold">
            {notice ?? (form.changed.length > 0 ? t('Alterações não salvas.') : '')}
          </p>
        </div>
        {patch.isError && (
          <p role="alert" className="text-sm font-bold text-danger">
            {errorMessage(patch.error, t)}
          </p>
        )}
      </form>

      <CopyTicket ticket={ticket} />
      <Origin ticket={ticket} />
      <History ticket={ticket} />
    </div>
  );
}

/** Copies the clean text; when the browser refuses, the text is there to select by hand. */
function CopyTicket({ ticket }: { ticket: TicketView }) {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const text = ticketText(ticket, t);

  function copy() {
    if (!navigator.clipboard?.writeText) {
      setState('manual');
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => setState('copied'),
      () => setState('manual'),
    );
  }

  return (
    <section aria-labelledby="copiar" className="space-y-3">
      <DayBreak as="h2" id="copiar">
        {t('Levar para o sistema da empresa')}
      </DayBreak>
      <p className="text-sm text-muted">
        {t(
          'O Larnape não se conecta ao sistema de chamados da empresa. Copie o texto e cole lá. Ele usa o que está salvo.',
        )}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button icon="copy" onClick={copy}>
          {t('Copiar texto do chamado')}
        </Button>
        <p role="status" className="text-sm font-bold">
          {state === 'copied' && (
            <span className="inline-flex items-center gap-1">
              <Icon name="check" size={18} /> {t('Copiado')}
            </span>
          )}
        </p>
      </div>
      {state === 'manual' && (
        <div className="space-y-2">
          <Callout tone="info">
            {t('O navegador não deixou copiar. Selecione o texto abaixo e copie à mão.')}
          </Callout>
          <TextAreaField
            label={t('Texto do chamado')}
            readOnly
            rows={10}
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono"
          />
        </div>
      )}
    </section>
  );
}

/** Where the ticket came from: the note, and the stretch quoted from it. */
function Origin({ ticket }: { ticket: TicketView }) {
  const { t } = useI18n();
  const notes = useWorkNotes();
  const sources = ticket.links.flatMap((link) => {
    const noteId =
      link.fromKind === 'note' ? link.fromId : link.toKind === 'note' ? link.toId : null;
    return noteId ? [{ noteId, excerpt: link.excerpt }] : [];
  });
  if (sources.length === 0) return null;
  return (
    <section aria-labelledby="origem" className="space-y-3">
      <DayBreak as="h2" id="origem">
        {t('De onde veio')}
      </DayBreak>
      <ul className="space-y-3">
        {sources.map((source, i) => {
          const note = notes.data?.find((n) => n.id === source.noteId);
          return (
            <li key={`${source.noteId}-${i}`}>
              <Card className="space-y-2 p-4 sm:p-4">
                <Link
                  to={`/trabalho/anotacoes/${source.noteId}`}
                  className="inline-flex min-h-11 items-center gap-2 font-bold break-words"
                >
                  <Icon name="note" />
                  {note
                    ? t('Anotação: {title}', { title: noteTitle(note, t('Sem título')) })
                    : t('Abrir a anotação de origem')}
                </Link>
                {note?.deletedAt && <p className="text-sm text-muted">{t('Está na lixeira.')}</p>}
                {source.excerpt && (
                  <blockquote className="border-l-2 border-line-strong pl-3 text-sm whitespace-pre-wrap text-muted">
                    {source.excerpt}
                  </blockquote>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function History({ ticket }: { ticket: TicketView }) {
  const { t, language } = useI18n();
  const comment = useCommentTicket(ticket.id);
  const [text, setText] = useState('');
  const when = new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: APP_TIME_ZONE,
  });
  const statusLabel = (value: string | null) =>
    value && value in STATUS_LABELS ? t(STATUS_LABELS[value as TicketStatus]) : (value ?? '');

  function describe(event: TicketEvent): string {
    switch (event.kind) {
      case 'created':
        return t('Chamado criado.');
      case 'status':
        return t('Status: {from} → {to}', {
          from: statusLabel(event.from),
          to: statusLabel(event.to),
        });
      case 'update': {
        const names = (event.text || event.to || '')
          .split(/[\s,]+/)
          .filter(Boolean)
          .map((name) => (FIELD_LABELS[name] ? t(FIELD_LABELS[name]) : name));
        return names.length > 0
          ? t('Campos alterados: {fields}.', { fields: names.join(', ') })
          : t('Chamado atualizado.');
      }
      default:
        return event.text;
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim() === '') return;
    comment.mutate(text.trim(), { onSuccess: () => setText('') });
  }

  return (
    <section aria-labelledby="historico" className="space-y-4">
      <DayBreak as="h2" id="historico">
        {t('Histórico')}
      </DayBreak>
      <ol className="space-y-2" aria-label={t('Linha do tempo do chamado')}>
        {ticket.events.map((event) => (
          <li
            key={event.id}
            className="grid gap-1 border-l-2 border-line-strong py-1 pl-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3"
          >
            <time dateTime={event.at} className="text-sm text-subtle">
              {when.format(new Date(event.at))}
            </time>
            <span className={event.kind === 'comment' ? 'whitespace-pre-wrap' : 'font-bold'}>
              {event.kind === 'comment' && (
                <span className="mr-1 font-bold">{t('Comentário:')}</span>
              )}
              {describe(event)}
            </span>
          </li>
        ))}
      </ol>
      <form onSubmit={submit} className="space-y-3">
        <TextAreaField
          label={t('Comentar')}
          value={text}
          maxLength={4_000}
          onChange={(e) => setText(e.target.value)}
        />
        <SensitiveHints text={text} />
        <Button type="submit" disabled={comment.isPending || text.trim() === ''}>
          {t('Adicionar comentário')}
        </Button>
        {comment.isError && (
          <p role="alert" className="text-sm font-bold text-danger">
            {errorMessage(comment.error, t)}
          </p>
        )}
      </form>
    </section>
  );
}
