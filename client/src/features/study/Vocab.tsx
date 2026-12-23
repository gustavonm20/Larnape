/** Words of an English lesson: hear the word, read what it means, hear it in use. */
import { IconButton } from '../../components/ui/Button.tsx';
import { useI18n } from '../../i18n/index.tsx';
import type { LessonBlock } from '../../../../shared/schemas/lesson.ts';
import { VoiceNotice } from './Listen.tsx';
import { useSpeaker } from './speech.ts';

type VocabData = Extract<LessonBlock, { vocab: unknown }>['vocab'];

export function Vocab({ vocab }: { vocab: VocabData }) {
  const { t } = useI18n();
  const speaker = useSpeaker();

  const listen = (key: string, text: string, label: string) => {
    const active = speaker.playing?.key === key;
    return (
      <IconButton
        icon={active ? 'close' : 'headphones'}
        label={active ? t('Parar') : label}
        disabled={speaker.status !== 'ready'}
        className="-my-1 shrink-0 disabled:opacity-40"
        onClick={() => (active ? speaker.stop() : speaker.play(key, [{ text }]))}
      />
    );
  };

  return (
    <div className="space-y-3">
      {speaker.failed && <VoiceNotice failed />}
      <ul className="grid gap-2 sm:grid-cols-2">
        {vocab.map((item, i) => (
          <li
            key={item.term}
            className="space-y-1 rounded-[var(--radius-row)] border border-line bg-surface p-3 pl-4"
          >
            <div className="flex items-start justify-between gap-2">
              <p lang="en" className="text-lg leading-snug font-bold">
                {item.term}
              </p>
              {listen(`term-${i}`, item.term, t('Ouvir "{text}"', { text: item.term }))}
            </div>
            <p lang="pt-BR" className="text-muted">
              {item.pt}
            </p>
            <div className="flex items-start justify-between gap-2 border-t border-line pt-2">
              <div>
                <p lang="en">{item.example}</p>
                <p lang="pt-BR" className="text-sm text-muted">
                  {item.examplePt}
                </p>
              </div>
              {listen(`example-${i}`, item.example, t('Ouvir o exemplo'))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
