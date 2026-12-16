/**
 * Original brand pieces: the wordmark (a small screen showing color bars,
 * beside the name in the ident face) and the clapperboard mascot.
 */
import { cn } from '../../lib/cn.ts';
import { ColorBars } from '../ui/Strip.tsx';

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-[0.02em]',
        className,
      )}
    >
      <ColorBars className="text-[1.05em]" />
      larnape
    </span>
  );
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
