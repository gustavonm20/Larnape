/**
 * The two listening exercises: write what you hear, and listen before choosing.
 * Both have a way on for who cannot listen now (no voice, no headphones, a bus).
 */
import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { ListenButtons, VoiceNotice } from '../study/Listen.tsx';
import { useSpeaker } from '../study/speech.ts';

export function Dictation({
  audio,
  value,
  onChange,
  onSubmit,
  onSkip,
  done,
}: {
  audio: string;
  value: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  /** Shows the sentence and goes on, without counting as an answer. */
  onSkip: () => void;
  done: boolean;
}) {
  const { t } = useI18n();
  const speaker = useSpeaker();
  return (
    <div className="space-y-4">
      <ListenButtons speaker={speaker} id="dictation" text={audio} primary={!done} />
      <VoiceNotice failed={speaker.failed} />
      <label className="block">
        <span className="font-bold">{t('O que você ouviu')}</span>
        <input
          lang="en"
          value={value}
          disabled={done}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            onSubmit();
          }}
          className="mt-2 block min-h-12 w-full rounded-[12px] border border-line-strong bg-surface px-4 text-lg"
        />
        <span className="mt-1 block text-sm text-subtle">
          {t('Maiúsculas e pontuação não contam.')}
        </span>
      </label>
      {!done && (
        <Button size="sm" variant="ghost" className="-ml-4" onClick={onSkip}>
          {t('Não consigo ouvir agora')}
        </Button>
      )}
    </div>
  );
}

/** The sentence of a "listen and choose" question. Reading it instead is a fair way to answer. */
export function ListenFirst({ audio, done }: { audio: string; done: boolean }) {
  const { t } = useI18n();
  const speaker = useSpeaker();
  const [reading, setReading] = useState(false);
  return (
    <div className="space-y-3">
      <ListenButtons speaker={speaker} id="listen" text={audio} primary={!done} />
      <VoiceNotice failed={speaker.failed} />
      {reading || done ? (
        <p lang="en" className="text-lg font-bold">
          {audio}
        </p>
      ) : (
        <Button size="sm" variant="ghost" className="-ml-4" onClick={() => setReading(true)}>
          {t('Não consigo ouvir agora: mostrar a frase')}
        </Button>
      )}
    </div>
  );
}
