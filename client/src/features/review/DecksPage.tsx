/**
 * Decks and cards of the Ensaios: add a deck, write your own cards, export to
 * Anki and pause or remove cards. Nothing here is required: the Ensaios work
 * with any mix of decks and own cards.
 */
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Badge, Callout, Spinner } from '../../components/ui/Card.tsx';
import { SelectField, TextAreaField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak, PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { ApiRequestError, api, errorMessage, queryKeys } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { DECK_TOPICS, type DeckTopic } from '../../../../shared/schemas/content.ts';
import type { CardView, CardsOverview, DeckView } from '../../../../shared/schemas/review.ts';
import { STATE_LABELS, cardCount, topicLabel, topicTone } from './parts.tsx';

function useRefreshCards() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: queryKeys.cards });
    void client.invalidateQueries({ queryKey: queryKeys.review });
  };
}

function DeckStrip({ deck }: { deck: DeckView }) {
  const { t } = useI18n();
  const refresh = useRefreshCards();
  const add = useMutation({ mutationFn: () => api.addDeck(deck.id), onSuccess: refresh });
  const missing = deck.cards - deck.added;

  return (
    <Strip
      as="li"
      quiet
      tone={topicTone(deck.topic)}
      lead={<span className="inline-block w-10">{deck.cards}</span>}
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          {deck.name}
          {deck.sample && <Badge tone="neutral">{t('amostra')}</Badge>}
        </span>
      }
      detail={
        <>
          {deck.description} {cardCount(deck.cards, t)}.
          {add.isError && (
            <span role="alert" className="block font-bold text-danger">
              {errorMessage(add.error, t)}
            </span>
          )}
        </>
      }
      aside={
        missing === 0 ? (
          <span className="inline-flex items-center gap-1 text-sm font-bold">
            <Icon name="check" size={18} /> {t('Adicionado')}
          </span>
        ) : (
          <Button
            size="sm"
            variant={deck.added === 0 ? 'primary' : 'secondary'}
            icon="plus"
            disabled={add.isPending}
            onClick={() => add.mutate()}
            aria-label={t('Adicionar o baralho {name}', { name: deck.name })}
          >
            {deck.added === 0 ? t('Adicionar') : t('Adicionar {n} novos', { n: missing })}
          </Button>
        )
      }
    />
  );
}

function NewCardForm() {
  const { t } = useI18n();
  const refresh = useRefreshCards();
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [topic, setTopic] = useState<DeckTopic>('linux');
  const [done, setDone] = useState(false);
  const create = useMutation({
    mutationFn: () => api.createCard({ front, back, topic }),
    onSuccess: () => {
      setFront('');
      setBack('');
      setDone(true);
      refresh();
    },
  });
  const issues = create.error instanceof ApiRequestError ? (create.error.body?.issues ?? []) : [];
  const errorFor = (path: string) => issues.find((i) => i.path === path)?.message;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setDone(false);
    create.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextAreaField
        label={t('Frente')}
        hint={t('A pergunta ou o comando. Uma ideia por card.')}
        value={front}
        rows={2}
        maxLength={2000}
        error={errorFor('front')}
        onChange={(e) => setFront(e.target.value)}
      />
      <TextAreaField
        label={t('Verso')}
        hint={t('A resposta, com as suas palavras.')}
        value={back}
        rows={3}
        maxLength={4000}
        error={errorFor('back')}
        onChange={(e) => setBack(e.target.value)}
      />
      <SelectField
        label={t('Assunto')}
        value={topic}
        onChange={(e) => setTopic(e.target.value as DeckTopic)}
        options={DECK_TOPICS.map((id) => ({ value: id, label: topicLabel(id, t) }))}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" icon="plus" disabled={create.isPending}>
          {t('Criar card')}
        </Button>
        <span role="status" className="text-sm text-muted">
          {done ? t('Card criado. Ele aparece nos Ensaios como novo.') : ''}
        </span>
      </div>
      {create.isError && issues.length === 0 && (
        <Callout tone="danger" role="alert">
          {errorMessage(create.error, t)}
        </Callout>
      )}
    </form>
  );
}

function AnkiExport({ total }: { total: number }) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    setError(null);
    try {
      const file = await api.ankiFile();
      const url = URL.createObjectURL(new Blob([file], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'larnape-ensaios.txt';
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };
  return (
    <div className="space-y-3">
      <p className="max-w-[65ch] text-muted">
        {t(
          'Gera um arquivo de texto com os seus cards (menos os pausados). No Anki 2.1.54 ou mais novo, use Arquivo › Importar e escolha o arquivo. O progresso das revisões não vai junto: no Anki os cards começam como novos.',
        )}
      </p>
      <Button icon="download" disabled={total === 0} onClick={() => void download()}>
        {t('Baixar arquivo para o Anki')}
      </Button>
      {error && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}
    </div>
  );
}

function CardRow({ card }: { card: CardView }) {
  const { t } = useI18n();
  const refresh = useRefreshCards();
  const [confirming, setConfirming] = useState(false);
  const pause = useMutation({
    mutationFn: () => api.patchCard(card.id, { suspended: !card.suspended }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: () => api.deleteCard(card.id), onSuccess: refresh });

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 last:border-b-0">
      <span className="min-w-0 flex-1 basis-56 break-words">
        <span className={card.suspended ? 'text-muted line-through' : undefined}>{card.front}</span>
        <span className="block text-sm text-muted">
          {card.suspended ? t('pausado') : t(STATE_LABELS[card.state])}
          {card.lapses === 1 ? ` · ${t('esquecido 1 vez')}` : ''}
          {card.lapses > 1 ? ` · ${t('esquecido {n} vezes', { n: card.lapses })}` : ''}
        </span>
      </span>
      <span className="flex gap-2">
        <Button
          size="sm"
          variant="ghost"
          disabled={pause.isPending}
          onClick={() => pause.mutate()}
          aria-label={
            card.suspended
              ? t('Retomar o card {front}', { front: card.front })
              : t('Pausar o card {front}', { front: card.front })
          }
        >
          {card.suspended ? t('Retomar') : t('Pausar')}
        </Button>
        {card.editable &&
          (confirming ? (
            <Button
              size="sm"
              variant="danger"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
              aria-label={t('Confirmar: apagar o card {front}', { front: card.front })}
            >
              {t('Confirmar')}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              icon="trash"
              onClick={() => setConfirming(true)}
              aria-label={t('Apagar o card {front}', { front: card.front })}
            >
              {t('Apagar')}
            </Button>
          ))}
      </span>
    </li>
  );
}

function CardList({ data }: { data: CardsOverview }) {
  const { t } = useI18n();
  const groups = new Map<string, CardView[]>();
  for (const card of data.cards) {
    const key = card.deckId ?? '';
    groups.set(key, [...(groups.get(key) ?? []), card]);
  }
  const deckName = (id: string) =>
    id === '' ? t('Seus cards') : (data.decks.find((d) => d.id === id)?.name ?? id);

  if (data.cards.length === 0) {
    return <p className="text-muted">{t('Você ainda não tem cards.')}</p>;
  }
  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([id, cards]) => (
        <details key={id} className="group">
          <summary className="min-h-11 cursor-pointer py-2 font-bold">
            {deckName(id)}{' '}
            <span className="figures font-normal text-muted">({cardCount(cards.length, t)})</span>
          </summary>
          <ul className="mt-2">
            {cards.map((card) => (
              <CardRow key={card.id} card={card} />
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

export function DecksPage() {
  usePageTitle('Baralhos e cards');
  const { t } = useI18n();
  const cards = useQuery({ queryKey: queryKeys.cards, queryFn: api.cards });

  if (cards.isPending) return <Spinner />;
  if (cards.isError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(cards.error, t)}
      </Callout>
    );
  }
  const data = cards.data;

  return (
    <div className="max-w-3xl space-y-10">
      <PageHeader
        title={t('Baralhos e cards')}
        lead={t('Escolha o que entra nos seus Ensaios. Dá para misturar baralhos e cards seus.')}
      >
        <Link to="/ensaios" className="inline-flex items-center gap-1 font-bold">
          <Icon name="arrowLeft" size={16} /> {t('Voltar aos Ensaios')}
        </Link>
      </PageHeader>

      <section aria-labelledby="baralhos" className="space-y-3">
        <DayBreak as="h2" id="baralhos">
          {t('Baralhos')}
        </DayBreak>
        {data.decks.length === 0 ? (
          <Callout>
            {t(
              'Ainda não há baralhos para o seu tema. Os seus próprios cards funcionam do mesmo jeito: crie-os logo abaixo.',
            )}
          </Callout>
        ) : (
          <>
            <ul className="grid gap-2">
              {data.decks.map((deck) => (
                <DeckStrip key={deck.id} deck={deck} />
              ))}
            </ul>
            <p className="text-sm text-muted">
              {t(
                'Os baralhos completos, com cerca de 200 cards, chegam na Fase 3. Adicionar de novo traz só os cards novos, sem mexer no que você já revisou.',
              )}
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="novo-card" className="space-y-3">
        <DayBreak as="h2" id="novo-card">
          {t('Criar um card')}
        </DayBreak>
        <NewCardForm />
      </section>

      <section aria-labelledby="anki" className="space-y-3">
        <DayBreak as="h2" id="anki">
          {t('Levar para o Anki')}
        </DayBreak>
        <AnkiExport total={data.cards.length} />
      </section>

      <section aria-labelledby="seus-cards" className="space-y-3">
        <DayBreak as="h2" id="seus-cards">
          {t('Todos os seus cards')}
        </DayBreak>
        <CardList data={data} />
      </section>
    </div>
  );
}
