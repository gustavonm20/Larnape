/**
 * A conversation in English: play it whole, line by line, slowly, with or without
 * the translation, or "Fale junto" (shadowing): the app says a line and waits for
 * the person to repeat it.
 *
 * With one name only it is a text (a ticket, an email): the name shows once.
 */
import { useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import type { LessonBlock } from '../../../../shared/schemas/lesson.ts';
import { VoiceNotice } from './Listen.tsx';
import { useSpeaker } from './speech.ts';

type DialogueData = Extract<LessonBlock, { dialogue: unknown }>['dialogue'];

export function Dialogue({ dialogue }: { dialogue: DialogueData }) {
  const { t } = useI18n();
  const speaker = useSpeaker();
  const [slow, setSlow] = useState(false);
  // Closed at first: listening comes before reading the translation.
  const [translated, setTranslated] = useState(false);
  const list = useRef<HTMLOListElement>(null);

  const { playing } = speaker;
  const people = [...new Set(dialogue.lines.map((line) => line.who))];
  const alone = people.length === 1;
  const whole = playing && !playing.key.startsWith('line-') ? playing : null;
  const now = playing
    ? playing.key.startsWith('line-')
      ? Number(playing.key.slice(5))
      : playing.index
    : null;
  const yourTurn = playing?.turn === 'you';
  const disabled = speaker.status !== 'ready';

  // Follows the conversation when it is longer than the screen.
  useEffect(() => {
    if (now !== null) list.current?.children[now]?.scrollIntoView?.({ block: 'nearest' });
  }, [now]);

  const line = (index: number, echo: boolean) => ({
    text: dialogue.lines[index]!.en,
    speaker: people.indexOf(dialogue.lines[index]!.who),
    slow,
    echo,
  });
  const all = (echo: boolean) => dialogue.lines.map((_, index) => line(index, echo));

  return (
    <section
      aria-label={
        alone
          ? t('Texto: {title}', { title: dialogue.title })
          : t('Diálogo: {title}', { title: dialogue.title })
      }
      className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-6"
    >
      <div>
        <h3 className="font-sans text-lg font-bold tracking-normal">{dialogue.title}</h3>
        {alone && <p className="text-sm text-muted">{people[0]}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          icon={whole?.key === 'all' ? 'close' : 'headphones'}
          disabled={disabled}
          onClick={() => (whole?.key === 'all' ? speaker.stop() : speaker.play('all', all(false)))}
        >
          {whole?.key === 'all' ? t('Parar') : alone ? t('Ouvir o texto') : t('Ouvir a conversa')}
        </Button>
        <Button
          icon={whole?.key === 'echo' ? 'close' : 'users'}
          disabled={disabled}
          onClick={() => (whole?.key === 'echo' ? speaker.stop() : speaker.play('echo', all(true)))}
        >
          {whole?.key === 'echo' ? t('Parar') : t('Fale junto')}
        </Button>
        <Toggle on={slow} onChange={setSlow}>
          {t('Devagar')}
        </Toggle>
        <Toggle on={translated} onChange={setTranslated}>
          {t('Tradução')}
        </Toggle>
      </div>
      <VoiceNotice failed={speaker.failed} />
      <p className="text-sm text-muted">
        {alone
          ? t('Em "Fale junto", o app lê uma frase e espera você repetir em voz alta.')
          : t('Em "Fale junto", o app diz uma fala e espera você repetir em voz alta.')}
      </p>
      <p className="sr-only" aria-live="polite">
        {yourTurn && t('Sua vez: repita a fala.')}
      </p>

      <ol ref={list} className="space-y-2">
        {dialogue.lines.map((item, index) => {
          const active = now === index;
          return (
            <li
              key={index}
              className={cn(
                'flex items-start gap-2 rounded-[var(--radius-row)] border p-2 sm:p-3',
                people.indexOf(item.who) % 2 === 1 && 'sm:ml-14',
                active ? 'border-text bg-raised ring-1 ring-text' : 'border-line',
              )}
            >
              <IconButton
                icon={active && !whole ? 'close' : 'headphones'}
                label={active && !whole ? t('Parar') : t('Ouvir a fala {n}', { n: index + 1 })}
                disabled={disabled}
                className="shrink-0 disabled:opacity-40"
                onClick={() =>
                  active && !whole
                    ? speaker.stop()
                    : speaker.play(`line-${index}`, [line(index, false)])
                }
              />
              <div className="min-w-0 flex-1 py-1">
                {(!alone || (active && yourTurn)) && (
                  <p className="flex flex-wrap items-center gap-x-3 text-sm font-bold text-muted">
                    {!alone && item.who}
                    {active && yourTurn && (
                      <span className="rounded-full bg-bar-languages px-2.5 py-0.5 text-ink">
                        {t('Sua vez: repita')}
                      </span>
                    )}
                  </p>
                )}
                <p lang="en" className="text-lg leading-snug">
                  {item.en}
                </p>
                {translated && (
                  <p lang="pt-BR" className="text-muted">
                    {item.pt}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Toggle({
  on,
  onChange,
  children,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  children: string;
}) {
  return (
    <Button aria-pressed={on} icon={on ? 'check' : undefined} onClick={() => onChange(!on)}>
      {children}
    </Button>
  );
}
