/** The English tab: the lessons of the topic, with the ear and the voice up front. */
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon, type IconName } from '../../components/ui/Icon.tsx';
import { DayBreak, PageHeader } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { LessonList } from './LessonList.tsx';
import { VoiceNotice } from './Listen.tsx';
import { NextLesson, TopicProgress } from './TopicPage.tsx';
import { RichText } from './RichText.tsx';
import { VideoSection } from './VideoCard.tsx';
import { useSpeaker } from './speech.ts';

/** How a lesson goes: a real sequence, so it is shown as one. */
const STEPS: ReadonlyArray<{ icon: IconName; title: string; text: string }> = [
  {
    icon: 'headphones',
    title: msg('Ouvir'),
    text: msg('uma conversa curta, na velocidade que quiser'),
  },
  {
    icon: 'search',
    title: msg('Reparar'),
    text: msg('como a frase é montada, com explicação em português'),
  },
  { icon: 'edit', title: msg('Praticar'), text: msg('montar, completar e escrever o que ouviu') },
  { icon: 'users', title: msg('Falar'), text: msg('repetir cada fala em voz alta, no seu tempo') },
];

/** Sounds that Portuguese speakers often mix up: heard side by side, the difference shows. */
const SOUNDS: ReadonlyArray<{ words: readonly [string, string]; tip: string }> = [
  {
    words: ['think', 'sink'],
    tip: msg('No **th**, a ponta da língua encosta nos dentes e o ar passa por cima dela.'),
  },
  {
    words: ['ship', 'sheep'],
    tip: msg('O **i** de **ship** é curto e relaxado. O **ee** de **sheep** é longo, com sorriso.'),
  },
  {
    words: ['worked', 'work it'],
    tip: msg('O **-ed** de **worked** soa como um "t" colado, sem criar outra sílaba.'),
  },
];

export function EnglishPage() {
  usePageTitle('Inglês');
  const { t } = useI18n();
  const query = useQuery({
    queryKey: queryKeys.topic('english'),
    queryFn: () => api.topic('english'),
  });

  if (query.isPending) return <Spinner />;
  if (query.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(query.error, t)}
      </Callout>
    );
  }
  const { lessons, videos } = query.data;

  return (
    <div className="space-y-10">
      <PageHeader
        title={t('Inglês')}
        lead={t(
          'Inglês de verdade para o trabalho: conversas curtas para ouvir, entender e falar.',
        )}
      >
        <TopicProgress lessons={lessons} />
      </PageHeader>

      <NextLesson topic="english" lessons={lessons} practice={t('Treinar o ouvido')} />
      <VoiceNotice />

      <section aria-labelledby="como-funciona" className="space-y-4">
        <DayBreak as="h2" id="como-funciona">
          {t('Como cada lição funciona')}
        </DayBreak>
        <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <li key={step.title} className="flex gap-3">
              <Icon name={step.icon} className="mt-0.5 shrink-0" />
              <span>
                <strong className="block">{t(step.title)}</strong>
                <span className="text-muted">{t(step.text)}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="space-y-6">
        <p className="text-muted">
          {t('Nada fica trancado: a ordem é só uma sugestão. Abra a lição que quiser.')}
        </p>
        <LessonList lessons={lessons} />
      </div>

      <Pronunciation />
      <VideoSection title={t('Vídeos de inglês')} videos={videos} />
    </div>
  );
}

function Pronunciation() {
  const { t } = useI18n();
  const speaker = useSpeaker();
  return (
    <section aria-labelledby="pronuncia" className="space-y-4">
      <DayBreak as="h2" id="pronuncia">
        {t('Pronúncia: sons que confundem')}
      </DayBreak>
      <p className="max-w-[60ch] text-muted">
        {t('Toque nas duas palavras, uma depois da outra, e repita em voz alta.')}
      </p>
      {speaker.failed && <VoiceNotice failed />}
      <ul className="grid gap-3 lg:grid-cols-3">
        {SOUNDS.map(({ words, tip }) => (
          <li
            key={words[0]}
            className="space-y-3 rounded-[var(--radius-row)] border border-line bg-surface p-4"
          >
            <div className="flex flex-wrap gap-2">
              {words.map((word) => {
                const active = speaker.playing?.key === word;
                return (
                  <Button
                    key={word}
                    lang="en"
                    icon={active ? 'close' : 'headphones'}
                    disabled={speaker.status !== 'ready'}
                    aria-pressed={active}
                    onClick={() => (active ? speaker.stop() : speaker.play(word, [{ text: word }]))}
                  >
                    {word}
                  </Button>
                );
              })}
            </div>
            <p className="text-muted">
              <RichText text={t(tip)} />
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
