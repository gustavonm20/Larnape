/**
 * Choice controls built on accessible primitives:
 * - ChoiceCards: one option (Radix RadioGroup, arrow keys move between options)
 * - CheckboxGroup: several options (native checkboxes in a fieldset)
 * - Scale: a 1–5 rating
 */
import { useId, type ReactNode } from 'react';
import { RadioGroup } from 'radix-ui';
import { cn } from '../../lib/cn.ts';
import { Icon } from './Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';

interface Option<T> {
  value: T;
  label: string;
  description?: string;
}

interface GroupShellProps {
  legendId: string;
  legend: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}

function GroupShell({ legendId, legend, hint, error, children, className }: GroupShellProps) {
  const { t } = useI18n();
  return (
    <div className={cn('space-y-2', className)}>
      <p id={legendId} className="font-bold text-text">
        {legend}
      </p>
      {hint && (
        <p id={`${legendId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${legendId}-error`} className="text-sm font-bold text-danger">
          {t(error)}
        </p>
      )}
    </div>
  );
}

const CARD =
  'flex min-h-11 items-start gap-3 rounded-[var(--radius-row)] border border-line-strong bg-surface px-4 py-3 text-left ' +
  'transition-colors duration-150 hover:border-text';
const CARD_CHECKED = 'border-text bg-raised ring-1 ring-text';

interface ChoiceCardsProps<T extends string | number> {
  legend: string;
  hint?: ReactNode;
  error?: string;
  value: T;
  options: ReadonlyArray<Option<T>>;
  onChange: (value: T) => void;
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}

const COLUMNS = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' };

export function ChoiceCards<T extends string | number>({
  legend,
  hint,
  error,
  value,
  options,
  onChange,
  columns = 2,
  className,
}: ChoiceCardsProps<T>) {
  const legendId = useId();
  return (
    <GroupShell legendId={legendId} legend={legend} hint={hint} error={error} className={className}>
      <RadioGroup.Root
        value={String(value)}
        onValueChange={(next) => {
          const match = options.find((o) => String(o.value) === next);
          if (match) onChange(match.value);
        }}
        aria-labelledby={legendId}
        aria-describedby={hint ? `${legendId}-hint` : undefined}
        className={cn('grid gap-2', COLUMNS[columns])}
      >
        {options.map((option) => {
          const checked = String(option.value) === String(value);
          return (
            <RadioGroup.Item
              key={String(option.value)}
              value={String(option.value)}
              className={cn(CARD, checked && CARD_CHECKED)}
            >
              <span
                aria-hidden
                className={cn(
                  'mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                  checked ? 'border-text' : 'border-line-strong',
                )}
              >
                <RadioGroup.Indicator className="h-2 w-2 rounded-full bg-text" />
              </span>
              <span>
                <span className="block font-bold text-text">{option.label}</span>
                {option.description && (
                  <span className="block text-sm text-muted">{option.description}</span>
                )}
              </span>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
    </GroupShell>
  );
}

interface CheckboxGroupProps<T extends string | number> {
  legend: string;
  hint?: ReactNode;
  error?: string;
  values: readonly T[];
  options: ReadonlyArray<Option<T>>;
  onChange: (values: T[]) => void;
  /** Maximum number of selected options; extra ones are disabled. */
  max?: number;
  columns?: 1 | 2 | 3 | 4;
  compact?: boolean;
  className?: string;
}

export function CheckboxGroup<T extends string | number>({
  legend,
  hint,
  error,
  values,
  options,
  onChange,
  max,
  columns = 2,
  compact,
  className,
}: CheckboxGroupProps<T>) {
  const legendId = useId();
  const full = max !== undefined && values.length >= max;
  return (
    <GroupShell legendId={legendId} legend={legend} hint={hint} error={error} className={className}>
      <fieldset
        aria-labelledby={legendId}
        aria-describedby={hint ? `${legendId}-hint` : undefined}
        className={cn('grid gap-2', compact ? 'grid-cols-4 sm:grid-cols-7' : COLUMNS[columns])}
      >
        {options.map((option) => {
          const checked = values.includes(option.value);
          const disabled = !checked && full;
          return (
            <label
              key={String(option.value)}
              className={cn(
                CARD,
                checked && CARD_CHECKED,
                compact && 'justify-center px-2',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                type="checkbox"
                className="peer sr-only"
                checked={checked}
                disabled={disabled}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...values, option.value]
                      : values.filter((v) => v !== option.value),
                  )
                }
              />
              <span
                aria-hidden
                className={cn(
                  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2',
                  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
                  checked ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
                )}
              >
                {checked && <Icon name="check" size={14} />}
              </span>
              <span>
                <span className="block font-bold text-text">{option.label}</span>
                {option.description && (
                  <span className="block text-sm text-muted">{option.description}</span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
    </GroupShell>
  );
}

interface ScaleProps {
  legend: string;
  hint?: ReactNode;
  value: number;
  onChange: (value: number) => void;
  /** Words for the two ends of the scale. */
  minLabel: string;
  maxLabel: string;
}

export function Scale({ legend, hint, value, onChange, minLabel, maxLabel }: ScaleProps) {
  const legendId = useId();
  const { t } = useI18n();
  return (
    <GroupShell legendId={legendId} legend={legend} hint={hint}>
      <RadioGroup.Root
        value={String(value)}
        onValueChange={(next) => onChange(Number(next))}
        aria-labelledby={legendId}
        orientation="horizontal"
        className="flex flex-wrap items-center gap-2"
      >
        <span className="w-full text-sm text-subtle sm:w-auto" aria-hidden>
          {minLabel}
        </span>
        {[1, 2, 3, 4, 5].map((n) => (
          <RadioGroup.Item
            key={n}
            value={String(n)}
            aria-label={
              t('{n} de 5', { n }) + (n === 1 ? ` (${minLabel})` : n === 5 ? ` (${maxLabel})` : '')
            }
            className={cn(
              'figures h-11 w-11 rounded-full border font-display font-semibold transition-colors duration-150',
              value === n
                ? 'border-accent bg-accent text-on-accent'
                : 'border-line-strong bg-surface text-text hover:border-text',
            )}
          >
            {n}
          </RadioGroup.Item>
        ))}
        <span className="text-sm text-subtle" aria-hidden>
          {maxLabel}
        </span>
      </RadioGroup.Root>
    </GroupShell>
  );
}
