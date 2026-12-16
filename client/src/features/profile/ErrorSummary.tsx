import { forwardRef } from 'react';
import { useI18n } from '../../i18n/index.tsx';
import { errorLabel, type FieldErrors } from './validation.ts';

/**
 * List of what needs fixing, shown above a form after a failed "Continuar" or
 * "Salvar". It receives focus so screen readers read it right away.
 */
export const ErrorSummary = forwardRef<HTMLDivElement, { errors: FieldErrors }>(
  function ErrorSummary({ errors }, ref) {
    const { t } = useI18n();
    const entries = Object.entries(errors);
    if (entries.length === 0) return null;
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role="alert"
        className="rounded-[var(--radius-row)] border border-danger bg-raised p-4"
      >
        <p className="font-bold text-text">
          {entries.length === 1
            ? t('Falta ajustar 1 campo:')
            : t('Falta ajustar {n} campos:', { n: entries.length })}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {entries.map(([key, message]) => (
            <li key={key}>
              <span className="font-bold text-text">{t(errorLabel(key))}:</span>{' '}
              {message ? t(message) : ''}
            </li>
          ))}
        </ul>
      </div>
    );
  },
);
