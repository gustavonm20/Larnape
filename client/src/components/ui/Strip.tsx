/**
 * The strip of a production stripboard (docs/adr/0015): colored cardstock with
 * dark ink and a tab of its series color on the left edge. It is the one bold
 * element of the interface; everything around it stays quiet.
 */
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn.ts';
import type { Series } from '../../../../shared/domain/catalog.ts';

export type StripTone = Series | 'plain';

// Full class names, so Tailwind finds them.
const FILL: Record<StripTone, string> = {
  data: 'bg-strip-data',
  code: 'bg-strip-code',
  tools: 'bg-strip-tools',
  systems: 'bg-strip-systems',
  cloud: 'bg-strip-cloud',
  security: 'bg-strip-security',
  languages: 'bg-strip-languages',
  career: 'bg-strip-career',
  plain: 'bg-strip-plain',
};

const TAB: Record<StripTone, string> = {
  data: 'bg-tab-data',
  code: 'bg-tab-code',
  tools: 'bg-tab-tools',
  systems: 'bg-tab-systems',
  cloud: 'bg-tab-cloud',
  security: 'bg-tab-security',
  languages: 'bg-tab-languages',
  career: 'bg-tab-career',
  plain: 'bg-tab-plain',
};

const SIZES = {
  sm: 'min-h-11 py-1.5 text-sm',
  md: 'min-h-14 py-2.5',
  lg: 'min-h-24 py-4 text-lg',
};

interface StripProps {
  tone?: StripTone;
  /** Left column: a day, a number, a date. Lines up across strips. */
  lead?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  /** Right column: a badge, a button, a count. */
  aside?: ReactNode;
  size?: keyof typeof SIZES;
  /** Draws the tab when it appears: the single page-load moment (today's strip). */
  drawTab?: boolean;
  /** A dashed edge: something planned but not open yet. */
  pending?: boolean;
  /** Plain cardstock with only the tab in color: keeps the color for what matters most. */
  quiet?: boolean;
  className?: string;
  as?: 'div' | 'li' | 'article';
  'aria-label'?: string;
  'aria-current'?: 'date' | 'step' | true;
}

export function Strip({
  tone = 'plain',
  lead,
  title,
  detail,
  aside,
  size = 'md',
  drawTab,
  pending,
  quiet,
  className,
  as: Tag = 'div',
  ...aria
}: StripProps) {
  return (
    <Tag
      {...aria}
      className={cn(
        'relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[3px] pr-3 pl-5 text-strip-ink',
        'border border-black/10',
        pending && 'border-dashed border-black/40',
        FILL[quiet ? 'plain' : tone],
        SIZES[size],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-0 left-0 w-2 rounded-l-[3px]',
          TAB[tone],
          drawTab && 'animate-tab',
        )}
      />
      <span className={cn('figures font-bold', !lead && 'hidden')}>{lead}</span>
      <span className="min-w-0">
        <span className="block font-bold leading-snug">{title}</span>
        {detail && <span className="block text-sm text-strip-ink-muted">{detail}</span>}
      </span>
      <span className={cn('flex items-center gap-2', !aside && 'hidden')}>{aside}</span>
    </Tag>
  );
}

/**
 * A "day break": the dark bar that separates shooting days on a real board.
 * Here it separates seasons, months and groups of strips.
 */
export function DayBreak({
  children,
  className,
  id,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  /** h2 when the break names a section of the page. */
  as?: 'div' | 'h2';
}) {
  return (
    <Tag
      id={id}
      className={cn(
        'flex items-center justify-between gap-3 rounded-[3px] bg-break px-3 py-1.5 text-sm font-bold text-on-break',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** The title of a page, like the title page of a screenplay: one face, no label above it. */
export function PageHeader({
  title,
  lead,
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="space-y-3">
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {lead && <p className="max-w-[65ch] text-muted">{lead}</p>}
      {children}
    </header>
  );
}
