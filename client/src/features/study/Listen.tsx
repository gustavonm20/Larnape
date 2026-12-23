/**
 * The controls of the English audio: "Ouvir", "Devagar" and what to say when this
 * browser has no voice to read with.
 */
import { Button } from '../../components/ui/Button.tsx';
import { Callout } from '../../components/ui/Card.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { setAllowRemoteVoice, useVoices, type Speaker } from './speech.ts';

/** One sentence, at normal speed or slowly. The button that is playing stops it. */
export function ListenButtons({
  speaker,
  id,
  text,
  primary = false,
}: {
  speaker: Speaker;
  /** Tells this sentence from the others on the page. */
  id: string;
  text: string;
  primary?: boolean;
}) {
  const { t } = useI18n();
  const playing = speaker.playing?.key;
  return (
    <div className="flex flex-wrap gap-2">
      {[
        { key: id, label: t('Ouvir'), slow: false },
        { key: `${id}-slow`, label: t('Ouvir devagar'), slow: true },
      ].map(({ key, label, slow }) => (
        <Button
          key={key}
          variant={primary && !slow ? 'primary' : 'secondary'}
          icon={playing === key ? 'close' : slow ? undefined : 'headphones'}
          disabled={speaker.status !== 'ready'}
          onClick={() => (playing === key ? speaker.stop() : speaker.play(key, [{ text, slow }]))}
        >
          {playing === key ? t('Parar') : label}
        </Button>
      ))}
    </div>
  );
}

/** Says why there is no sound, and what can be done. Nothing at all when the voice is fine. */
export function VoiceNotice({ failed = false }: { failed?: boolean }) {
  const { t } = useI18n();
  const { status, remoteName } = useVoices();

  if (status === 'remote-only') {
    return (
      <Callout title={t('A voz em inglês deste navegador funciona pela internet')}>
        <p>
          {t(
            'Para ler em voz alta, o navegador enviaria as frases em inglês da lição para o serviço da voz ({name}). Só as frases da lição: nada do que você escreve vai junto.',
            { name: remoteName ?? '' },
          )}
        </p>
        <p className="mt-1">
          {t(
            'Se preferir não usar, instale uma voz em inglês nas configurações de fala do aparelho.',
          )}
        </p>
        <Button size="sm" className="mt-3" onClick={() => setAllowRemoteVoice(true)}>
          {t('Usar essa voz')}
        </Button>
      </Callout>
    );
  }
  if (status === 'none' || status === 'unsupported') {
    return (
      <Callout title={t('Este navegador não tem uma voz em inglês')}>
        {t(
          'Dá para seguir a lição lendo as frases. Para ouvir, instale uma voz em inglês nas configurações de fala do aparelho ou abra o Larnape em outro navegador.',
        )}
      </Callout>
    );
  }
  if (failed) {
    return (
      <p role="status" className="text-sm text-muted">
        {t('O áudio não tocou. Confira o volume e tente de novo.')}
      </p>
    );
  }
  if (status === 'ready' && remoteName) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
        {t('A voz em uso funciona pela internet.')}
        <button
          type="button"
          onClick={() => setAllowRemoteVoice(false)}
          className="min-h-11 font-bold text-accent-text underline underline-offset-4"
        >
          {t('Parar de usar')}
        </button>
      </p>
    );
  }
  return null;
}
