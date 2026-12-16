import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn.ts';
import { Icon, type IconName } from './Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6',
        className,
      )}
      {...rest}
    />
  );
}

type Tone = 'neutral' | 'accent' | 'success' | 'danger' | 'info' | 'series';

const BADGE_TONES: Record<Tone, string> = {
  neutral: 'border-line-strong text-muted',
  accent: 'border-text text-text',
  success: 'border-success text-success',
  danger: 'border-danger text-danger',
  info: 'border-info text-info',
  series: 'border-current',
};

interface BadgeProps {
  tone?: Tone;
  icon?: IconName;
  className?: string;
  title?: string;
  children: ReactNode;
}

/** Small label. Color is never the only signal: badges always carry text. */
export function Badge({ tone = 'neutral', icon, className, title, children }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

const CALLOUT_TONES = {
  info: { border: 'border-info', icon: 'info' as const, iconClass: 'text-info' },
  accent: {
    border: 'border-line-strong',
    icon: 'sparkle' as const,
    iconClass: 'text-text',
  },
  danger: { border: 'border-danger', icon: 'alert' as const, iconClass: 'text-danger' },
  success: { border: 'border-success', icon: 'check' as const, iconClass: 'text-success' },
};

interface CalloutProps {
  tone?: keyof typeof CALLOUT_TONES;
  title?: string;
  children: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}

export function Callout({ tone = 'info', title, children, className, role }: CalloutProps) {
  const style = CALLOUT_TONES[tone];
  return (
    <div
      role={role}
      className={cn(
        'flex gap-3 rounded-[var(--radius-row)] border bg-raised p-4 text-sm',
        style.border,
        className,
      )}
    >
      <Icon name={style.icon} className={cn('mt-0.5 shrink-0', style.iconClass)} />
      <div className="space-y-1">
        {title && <p className="font-bold text-text">{title}</p>}
        <div className="text-muted">{children}</div>
      </div>
    </div>
  );
}

interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  className?: string;
}

export function ProgressBar({ value, max, label, className }: ProgressBarProps) {
  const percent = Math.round((Math.min(value, max) / max) * 100);
  return (
    <div className={className}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${percent}%`}
        className="h-2.5 overflow-hidden rounded-full bg-sunken"
      >
        <div
          className="h-full rounded-full bg-text transition-[width] duration-300 ease-standard"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div role="status" className="flex items-center gap-3 p-6 text-muted">
      <span className="font-mono text-accent-text animate-cursor" aria-hidden>
        ▍
      </span>
      {label ?? t('Carregando…')}
    </div>
  );
}
