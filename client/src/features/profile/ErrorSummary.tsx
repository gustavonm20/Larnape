import { forwardRef } from 'react';
import { errorLabel, type FieldErrors } from './validation.ts';

/**
 * List of what needs fixing, shown above a form after a failed "Continuar" or
 * "Salvar". It receives focus so screen readers read it right away.
 */
export const ErrorSummary = forwardRef<HTMLDivElement, { errors: FieldErrors }>(
  function ErrorSummary({ errors }, ref) {
    const entries = Object.entries(errors);
    if (entries.length === 0) return null;
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role="alert"
        className="rounded-md border-l-4 border-danger bg-sunken p-4"
      >
        <p className="font-bold text-text">
          {entries.length === 1
            ? 'Falta ajustar 1 campo:'
            : `Falta ajustar ${entries.length} campos:`}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {entries.map(([key, message]) => (
            <li key={key}>
              <span className="font-bold text-text">{errorLabel(key)}:</span> {message}
            </li>
          ))}
        </ul>
      </div>
    );
  },
);
