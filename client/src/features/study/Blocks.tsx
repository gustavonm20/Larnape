/** The reading of a lesson, block by block (the kinds are in shared/schemas/content.ts). */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../components/ui/Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import type { ExerciseView, LessonBlock } from '../../../../shared/schemas/lesson.ts';
import { Exercise, type AnswerResult } from '../player/Exercise.tsx';
import { Dialogue } from './Dialogue.tsx';
import { RichText } from './RichText.tsx';
import { Vocab } from './Vocab.tsx';

export function Blocks({
  content,
  onChecked,
}: {
  content: readonly LessonBlock[];
  onChecked: (exercise: ExerciseView, result: AnswerResult) => void;
}) {
  return (
    <div className="space-y-5">
      {content.map((block, i) => (
        <Block key={i} block={block} onChecked={onChecked} />
      ))}
    </div>
  );
}

function Block({
  block,
  onChecked,
}: {
  block: LessonBlock;
  onChecked: (exercise: ExerciseView, result: AnswerResult) => void;
}) {
  const { t } = useI18n();
  if ('heading' in block) {
    return (
      <h2 className="pt-6 text-xl leading-snug">
        <RichText text={block.heading} />
      </h2>
    );
  }
  if ('text' in block) {
    return (
      <p className="max-w-[65ch] text-lg leading-relaxed whitespace-pre-line">
        <RichText text={block.text} />
      </p>
    );
  }
  if ('list' in block) {
    const List = block.ordered ? 'ol' : 'ul';
    return (
      <List
        className={cn(
          'max-w-[65ch] space-y-2 pl-6 text-lg leading-relaxed',
          block.ordered ? 'list-decimal marker:font-bold' : 'list-disc',
        )}
      >
        {block.list.map((item) => (
          <li key={item}>
            <RichText text={item} />
          </li>
        ))}
      </List>
    );
  }
  if ('code' in block) {
    return (
      <figure>
        {(block.caption || block.lang) && (
          <figcaption className="mb-1.5 flex flex-wrap justify-between gap-x-4 text-sm text-muted">
            <span>{block.caption && <RichText text={block.caption} />}</span>
            <span>{block.lang}</span>
          </figcaption>
        )}
        <Scrollable label={t('Código')}>
          <pre className="p-4 font-mono text-[0.95rem] leading-relaxed">{block.code}</pre>
        </Scrollable>
      </figure>
    );
  }
  if ('tip' in block) {
    return (
      <Aside icon="sparkle" title={t('Dica')}>
        <RichText text={block.tip} />
      </Aside>
    );
  }
  if ('warning' in block) {
    return (
      <Aside icon="alert" title={t('Cuidado')} strong>
        <RichText text={block.warning} />
      </Aside>
    );
  }
  if ('table' in block) {
    return (
      <Scrollable label={t('Tabela')}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {block.table.head.map((cell, i) => (
                <th key={i} scope="col" className="min-w-36 px-4 py-3 align-bottom font-bold">
                  <RichText text={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-surface">
            {block.table.rows.map((row, i) => (
              <tr key={i} className="border-t border-line">
                {row.map((cell, j) => (
                  <td key={j} className="px-4 py-3 align-top">
                    <RichText text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Scrollable>
    );
  }
  if ('check' in block) {
    const exercise = block.check;
    return (
      <div className="rounded-[var(--radius-card)] border-2 border-line-strong bg-surface p-4 sm:p-6">
        <Exercise
          inline
          exercise={exercise}
          position={t('Teste rápido')}
          onAnswered={(result) => onChecked(exercise, result)}
        />
      </div>
    );
  }
  if ('dialogue' in block) return <Dialogue dialogue={block.dialogue} />;
  return <Vocab vocab={block.vocab} />;
}

/**
 * Wide things scroll inside their own box, so the page never does. The box takes the
 * focus because that is how the arrow keys scroll it.
 */
function Scrollable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region needs the keyboard
      tabIndex={0}
      className="overflow-x-auto rounded-[var(--radius-row)] border border-line bg-sunken"
    >
      {children}
    </div>
  );
}

function Aside({
  icon,
  title,
  strong = false,
  children,
}: {
  icon: IconName;
  title: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <aside
      className={cn(
        'flex max-w-[68ch] gap-3 rounded-[var(--radius-row)] border bg-raised p-4',
        strong ? 'border-danger' : 'border-line-strong',
      )}
    >
      <Icon name={icon} className={cn('mt-0.5 shrink-0', strong && 'text-danger')} />
      <div>
        <p className="font-bold">{title}</p>
        <p className="whitespace-pre-line text-muted">{children}</p>
      </div>
    </aside>
  );
}
