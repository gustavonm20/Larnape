/**
 * A YouTube video that explains the topic. Nothing is asked from YouTube, not even
 * a picture, until the person clicks: only then does the player load, from the
 * domain without cookies (the server's CSP allows no other).
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import type { VideoView } from '../../../../shared/schemas/lesson.ts';
import { RichText } from './RichText.tsx';
import { LINK } from './ui.ts';

export function VideoCard({ video }: { video: VideoView }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);

  // The button that was pressed gives its place to the player.
  useEffect(() => {
    if (playing) player.current?.focus();
  }, [playing]);

  return (
    <article className="space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5">
      {playing && (
        <iframe
          ref={player}
          src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1`}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          // YouTube refuses to play without knowing which address asked (only the origin goes).
          referrerPolicy="strict-origin-when-cross-origin"
          className="aspect-video w-full rounded-[var(--radius-row)] border-0 bg-sunken"
        />
      )}
      <div className="space-y-1">
        <h3 className="font-sans text-lg leading-snug font-bold tracking-normal">{video.title}</h3>
        <p className="text-sm text-muted">
          {video.language === 'en'
            ? t('{channel}, {n} min, em inglês', { channel: video.channel, n: video.minutes })
            : t('{channel}, {n} min, em português', { channel: video.channel, n: video.minutes })}
        </p>
      </div>
      <p>
        <RichText text={video.why} />
      </p>
      <div className="flex flex-wrap gap-2">
        {video.embeddable && !playing && (
          <Button
            icon="play"
            onClick={() => setPlaying(true)}
            aria-label={t('Assistir aqui: {title}', { title: video.title })}
          >
            {t('Assistir aqui')}
          </Button>
        )}
        <a
          href={`https://www.youtube.com/watch?v=${video.id}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('Abrir no YouTube, em outra aba: {title}', { title: video.title })}
          className={LINK.secondary}
        >
          <Icon name="external" size={18} />
          {t('Abrir no YouTube')}
        </a>
      </div>
    </article>
  );
}

/** The videos of a lesson or a topic, under a title of its own. */
export function VideoSection({ title, videos }: { title: string; videos: readonly VideoView[] }) {
  const { t } = useI18n();
  if (videos.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-4">
      <DayBreak as="h2">{title}</DayBreak>
      <p className="text-sm text-muted">
        {t('Precisam de internet. Nada é carregado do YouTube antes do seu clique.')}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {videos.map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </div>
    </section>
  );
}
