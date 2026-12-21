import type { ReactNode } from 'react';
import { Dialog as RadixDialog, Switch as RadixSwitch } from 'radix-ui';
import { cn } from '../../lib/cn.ts';
import { IconButton } from './Button.tsx';
import { useI18n } from '../../i18n/index.tsx';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Modal dialog: traps focus, closes with Esc and returns focus to the trigger. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: DialogProps) {
  const { t } = useI18n();
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-[#040914]/70" />
        <RadixDialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 max-h-[85dvh] w-[min(92vw,34rem)] -translate-x-1/2 -translate-y-1/2',
            'overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-overlay animate-rise',
            className,
          )}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <RadixDialog.Title className="font-display text-xl font-semibold tracking-tight">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close asChild>
              <IconButton icon="close" label={t('Fechar')} />
            </RadixDialog.Close>
          </div>
          {description && (
            <RadixDialog.Description className="mb-4 text-muted">
              {description}
            </RadixDialog.Description>
          )}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export function Switch({ checked, onCheckedChange, label, description }: SwitchProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block font-bold text-text">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <RadixSwitch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors duration-150',
          checked ? 'border-accent bg-accent' : 'border-line-strong bg-sunken',
        )}
      >
        <RadixSwitch.Thumb
          className={cn(
            'block h-5 w-5 rounded-full transition-transform duration-150 ease-standard',
            checked ? 'translate-x-5 bg-on-accent' : 'translate-x-0.5 bg-muted',
          )}
        />
      </RadixSwitch.Root>
    </label>
  );
}
