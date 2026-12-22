/**
 * Original brand pieces: the Page-Step logo (ADR 0018) and the clapperboard mascot.
 */
import { cn } from '../../lib/cn.ts';
import { LOGO_PATHS, LOGO_VIEWBOX } from './logo-art.ts';
import type { LogoFill } from './logo-art.ts';

/**
 * The spine, the first page and the name take the text color: the logo's ink in
 * the light theme, its paper in the dark one. The blue and amber pages stay.
 */
const FILL: Record<LogoFill, string> = {
  ink: 'var(--text)',
  text: 'var(--text)',
  blue: 'var(--brand-blue)',
  amber: 'var(--brand-amber)',
};

/** The symbol alone (the pages, without the name), cut from the lockup. */
const SYMBOL_VIEWBOX = '0 -11.5 76 76';

interface WordmarkProps {
  className?: string;
  /** One color, the text color: the discreet version used by the Modo Trabalho. */
  mono?: boolean;
  /** Only the symbol, for narrow headers. */
  symbolOnly?: boolean;
}

/** The logo: symbol and name. Sized by the font size (`text-xl` by default). */
export function Wordmark({ className = 'text-xl', mono, symbolOnly }: WordmarkProps) {
  const paths = symbolOnly ? LOGO_PATHS.filter((path) => path.fill !== 'text') : LOGO_PATHS;
  return (
    <svg
      viewBox={symbolOnly ? SYMBOL_VIEWBOX : LOGO_VIEWBOX}
      role="img"
      aria-label="Larnape"
      className={cn('block h-[1.6em] w-auto shrink-0', className)}
    >
      {paths.map((path) => (
        <path key={path.fill} d={path.d} fill={mono ? 'var(--text)' : FILL[path.fill]} />
      ))}
    </svg>
  );
}

/** The symbol in one color as an SVG data address, for the discreet browser tab. */
export function monoFaviconHref(): string {
  const d = LOGO_PATHS.filter((path) => path.fill !== 'text')
    .map((path) => path.d)
    .join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_VIEWBOX}">` +
    '<style>path{fill:#0F1B33}@media (prefers-color-scheme:dark){path{fill:#F7F4EE}}</style>' +
    `<path d="${d}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

interface ClapperProps {
  size?: number;
  /** "idle" or "cheer" (open slate). */
  mood?: 'idle' | 'cheer';
  className?: string;
  title?: string;
}

/** The stripes of the hinged bar, in the colors of the series. */
const STRIPES = ['var(--bar-code)', 'var(--bar-data)', 'var(--bar-tools)', 'var(--bar-systems)'];

/**
 * Mascot: a clapperboard with a face. Simple shapes, theme colors, no external art.
 */
export function Clapper({ size = 96, mood = 'idle', className, title }: ClapperProps) {
  const open = mood === 'cheer';
  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* hinged top bar, striped with the series colors */}
      <g
        style={{
          transformOrigin: '14px 34px',
          transform: `rotate(${open ? -22 : -6}deg)`,
          transition: 'transform var(--duration-base) var(--ease-spring)',
        }}
      >
        <rect x="12" y="22" width="72" height="12" rx="4" fill="var(--ink)" />
        {STRIPES.map((color, i) => (
          <path key={color} d={`M${22 + i * 16} 22 h8 l-8 12 h-8z`} fill={color} />
        ))}
      </g>
      {/* slate body */}
      <rect x="12" y="36" width="72" height="46" rx="10" fill="var(--text)" />
      {/* face */}
      <circle cx="38" cy="58" r="4.5" fill="var(--bg)" />
      <circle cx="58" cy="58" r="4.5" fill="var(--bg)" />
      <circle cx="39.5" cy="56.5" r="1.4" fill="var(--text)" />
      <circle cx="59.5" cy="56.5" r="1.4" fill="var(--text)" />
      <path
        d={open ? 'M40 68 q8 9 16 0' : 'M41 69 q7 4 14 0'}
        stroke="var(--bg)"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
