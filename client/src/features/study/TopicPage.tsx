/** One topic: go on with the next lesson, practice, or open any lesson or video. */
import { Link, Navigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Callout, ProgressBar, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { BAR_FILL, PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import type { LessonSummary } from '../../../../shared/schemas/lesson.ts';
import { LessonList } from './LessonList.tsx';
import { RichText } from './RichText.tsx';
import { VideoSection } from './VideoCard.tsx';
import { isFinished, nextLesson } from './topics.ts';
import { LINK, SCREEN } from './ui.ts';

export function TopicPage() {
  const { topic = '' } = useParams();
  // English has a page of its own.
  if (topic === 'english') return <Navigate to="/ingles" replace />;
  return <Topic key={topic} topic={topic} />;
}

function Topic({ topic }: { topic: string }) {
  const { t } = useI18n();
  const query = useQuery({ queryKey: queryKeys.topic(topic), queryFn: () => api.topic(topic) });
  usePageTitle(topicLabel(topic));

  if (query.isPending) return <Spinner />;
  if (query.isLoadingError) {
    return (
      <div className="space-y-4">
        <Callout tone="danger" role="alert">
          {errorMessage(query.error, t)}
        </Callout>
        <Link to="/" className={LINK.plain}>
          {t('Ver os temas')}
        </Link>
      </div>
    );
  }
  const { lessons, videos } = query.data;

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <Link to="/" className={LINK.plain}>
          <Icon name="arrowLeft" size={18} />
          {t('Ver os temas')}
        </Link>
        <PageHeader title={t(topicLabel(topic))}>
          <TopicProgress lessons={lessons} />
        </PageHeader>
      </div>
      <NextLesson topic={topic} lessons={lessons} practice={t('Treinar exercícios')} />
      <div className="space-y-6">
        <p className="text-muted">
          {t('Nada fica trancado: a ordem é só uma sugestão. Abra a lição que quiser.')}
        </p>
        <LessonList lessons={lessons} />
      </div>
      <VideoSection title={t('Vídeos sobre este tema')} videos={videos} />
    </div>
  );
}

export function TopicProgress({ lessons }: { lessons: readonly LessonSummary[] }) {
  const { t } = useI18n();
  const done = lessons.filter(isFinished).length;
  const text = t('{n} de {total} lições concluídas', { n: done, total: lessons.length });
  return (
    <div className="max-w-sm space-y-2">
      <p className="text-sm text-muted">{text}</p>
      <ProgressBar value={done} max={lessons.length} label={text} />
    </div>
  );
}

/** The big screen: the lesson to go on with, or practice when all of them are done. */
export function NextLesson({
  topic,
  lessons,
  practice,
}: {
  topic: string;
  lessons: readonly LessonSummary[];
  /** The words of the practice link. */
  practice: string;
}) {
  const { t } = useI18n();
  const next = nextLesson(lessons);
  const begun = next?.status === 'in-progress';
  return (
    <section aria-labelledby="proxima-licao" className={cn(SCREEN, BAR_FILL[topicSeries(topic)])}>
      <p className="font-bold text-ink-muted">
        {!next ? t('Tudo concluído') : begun ? t('Continue de onde parou') : t('Próxima lição')}
      </p>
      <h2
        id="proxima-licao"
        className="mt-2 max-w-[24ch] text-[clamp(1.5rem,1.1rem+2vw,2.5rem)] leading-[1.1]"
      >
        {next ? <RichText text={next.title} /> : t('Você concluiu todas as lições deste tema.')}
      </h2>
      <p className="mt-3 max-w-[50ch] text-lg text-ink-muted">
        {next ? (
          <RichText text={next.summary} />
        ) : (
          t('Treinar de vez em quando mantém tudo fresco.')
        )}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {next && (
          <Link to={`/licao/${next.id}`} className={LINK.onScreen}>
            <Icon name="play" />
            {begun ? t('Continuar a lição') : t('Começar a lição')}
          </Link>
        )}
        <Link to={`/treino/${topic}`} className={next ? LINK.onScreenQuiet : LINK.onScreen}>
          {practice}
        </Link>
        {next && <span className="px-1">{t('{n} min', { n: next.minutes })}</span>}
      </div>
    </section>
  );
}
