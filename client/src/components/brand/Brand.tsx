/** Original brand pieces: the wordmark with a code cursor and the clapperboard mascot. */
import { cn } from '../../lib/cn.ts';

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-mono text-xl font-bold tracking-tight', className)}>
      larnape
      <span className="animate-cursor text-accent-text" aria-hidden>
        _
      </span>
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
      {/* hinged top bar */}
      <g
        style={{
          transformOrigin: '14px 34px',
          transform: `rotate(${open ? -22 : -6}deg)`,
          transition: 'transform var(--duration-base) var(--ease-spring)',
        }}
      >
        <rect x="12" y="22" width="72" height="12" rx="3" fill="var(--accent)" />
        {[24, 40, 56, 72].map((x) => (
          <path key={x} d={`M${x} 22 l-8 12`} stroke="var(--bg)" strokeWidth="5" />
        ))}
      </g>
      {/* slate body */}
      <rect x="12" y="36" width="72" height="46" rx="6" fill="var(--text)" />
      <rect x="18" y="42" width="60" height="4" rx="2" fill="var(--bg)" opacity="0.15" />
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
