/**
 * The pieces of the programming schedule (docs/adr/0017).
 *
 * - Strip: one row of a schedule. Neutral, with a chip in the series color on
 *   the left, like a channel number. The color says which series; the text
 *   always says it too.
 * - DayBreak: the name of a group of rows (a season, a month).
 * - PageHeader: the title of a page, in the ident face.
 * - ColorBars: the bars of a test pattern, the brand's mark.
 */
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn.ts';
import type { Series } from '../../../../shared/domain/catalog.ts';

export type StripTone = Series | 'plain';

// Full class names, so Tailwind finds them.
export const BAR_FILL: Record<StripTone, string> = {
  data: 'bg-bar-data',
  code: 'bg-bar-code',
  tools: 'bg-bar-tools',
  systems: 'bg-bar-systems',
  cloud: 'bg-bar-cloud',
  security: 'bg-bar-security',
  languages: 'bg-bar-languages',
  career: 'bg-bar-career',
  plain: 'bg-bar-plain',
};

/** The series color as an outline, for the quiet chips. */
const BAR_OUTLINE: Record<StripTone, string> = {
  data: 'border-series-data',
  code: 'border-series-code',
  tools: 'border-series-tools',
  systems: 'border-series-systems',
  cloud: 'border-series-cloud',
  security: 'border-series-security',
  languages: 'border-series-languages',
  career: 'border-series-career',
  plain: 'border-line-strong',
};

const SIZES = {
  sm: { row: 'min-h-12 gap-x-3 p-1.5 pr-3 text-sm', chip: 'min-h-9 min-w-9 px-2 text-xs' },
  md: { row: 'min-h-16 gap-x-4 p-2 pr-4', chip: 'min-h-12 min-w-12 px-2.5 text-sm' },
  lg: { row: 'min-h-24 gap-x-4 p-3 pr-5 text-lg', chip: 'min-h-18 min-w-18 px-3 text-base' },
};

interface StripProps {
  tone?: StripTone;
  /** The chip: a day, a number, a date. Lines up across rows. */
  lead?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  /** Right column: a badge, a button, a count. */
  aside?: ReactNode;
  size?: keyof typeof SIZES;
  /** Marks the row that matters now (today, the current step). */
  drawTab?: boolean;
  /** A dashed edge: something planned but not open yet. */
  pending?: boolean;
  /** An outlined chip: keeps the full color for what matters most. */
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
  const sizes = SIZES[size];
  return (
    <Tag
      {...aria}
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-y-2 rounded-[var(--radius-row)] border sm:grid-cols-[auto_minmax(0,1fr)_auto]',
        pending
          ? 'border-dashed border-line-strong bg-transparent'
          : drawTab
            ? 'border-text bg-surface ring-1 ring-text'
            : 'border-line bg-surface',
        sizes.row,
        className,
      )}
    >
      {lead ? (
        <span
          className={cn(
            'figures flex items-center justify-center rounded-[var(--radius-chip)] font-display font-semibold tracking-tight',
            quiet ? cn('border-2 text-text', BAR_OUTLINE[tone]) : cn('text-ink', BAR_FILL[tone]),
            sizes.chip,
            aside != null && aside !== false && 'row-span-2 sm:row-span-1',
          )}
        >
          {lead}
        </span>
      ) : (
        // Without a lead, a slim bar keeps the series color in the row.
        <span
          aria-hidden
          className={cn(
            'w-1.5 self-stretch rounded-full',
            quiet ? cn('border-2', BAR_OUTLINE[tone]) : BAR_FILL[tone],
            aside != null && aside !== false && 'row-span-2 sm:row-span-1',
          )}
        />
      )}
      <span className="min-w-0">
        <span className="block font-bold leading-snug">{title}</span>
        {detail && <span className="block text-sm text-muted">{detail}</span>}
      </span>
      {/* On a phone the right column drops below the title, so the title keeps its width. */}
      <span
        className={cn(
          'col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto',
          !aside && 'hidden',
        )}
      >
        {aside}
      </span>
    </Tag>
  );
}

/** The name of a group of rows, with a fine rule that runs to the edge. */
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
        'flex items-center gap-4 font-display text-base font-semibold tracking-tight text-text',
        "after:h-px after:min-w-8 after:flex-1 after:bg-line after:content-['']",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** The title of a page: the ident face, large, with an optional lead below. */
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
    <header className="space-y-4">
      <h1 className="text-[clamp(2rem,1.3rem+2.6vw,3.0625rem)] leading-[1.08]">{title}</h1>
      {lead && <p className="max-w-[60ch] text-lg text-muted">{lead}</p>}
      {children}
    </header>
  );
}

/** The order of the bars, as on a test pattern. */
export const COLOR_BARS: readonly StripTone[] = [
  'plain',
  'code',
  'data',
  'tools',
  'systems',
  'security',
  'cloud',
];

/** The brand's mark: the bars of a test pattern inside a small screen. Decorative. */
export function ColorBars({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-[1em] w-[1.35em] overflow-hidden rounded-[0.22em] border-2 border-text',
        className,
      )}
    >
      {COLOR_BARS.map((tone) => (
        <span key={tone} className={cn('h-full flex-1', BAR_FILL[tone])} />
      ))}
    </span>
  );
}
