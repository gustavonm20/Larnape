/**
 * "Pessoas": everyone who studies with this Larnape. Choosing a person is
 * remembered on this device; "Adicionar uma pessoa" opens a new onboarding.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { Wordmark } from '../../components/brand/Brand.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { useAppState } from '../../lib/api.ts';
import { switchPerson } from '../../lib/person.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')
  ).toUpperCase();
}

export function PeoplePage() {
  usePageTitle('Pessoas');
  const state = useAppState();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [opening, setOpening] = useState<number | null>(null);

  if (!state.data) return <Spinner />;
  const { people, person } = state.data;

  async function choose(id: number) {
    setOpening(id);
    await switchPerson(client, id);
    await navigate('/', { replace: true });
  }

  return (
    <div className="spotlight min-h-dvh">
      <main id="conteudo" className="mx-auto max-w-xl space-y-8 px-4 py-10">
        <Wordmark />
        <header className="space-y-2">
          <p className="font-mono text-sm text-accent-text">ELENCO</p>
          <h1 className="text-3xl font-bold">Pessoas neste Larnape</h1>
          <p className="text-muted">
            Cada pessoa tem o próprio roteiro, ritmo e configurações. A escolha fica guardada neste
            aparelho.
          </p>
        </header>

        <ul className="grid gap-3" aria-label="Pessoas">
          {people.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={opening !== null}
                onClick={() => void choose(p.id)}
                className="flex min-h-14 w-full items-center gap-4 rounded-md border border-line-strong bg-surface px-4 py-3 text-left transition-colors duration-150 hover:border-text"
              >
                <span
                  aria-hidden
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-raised font-mono font-bold text-accent-text"
                >
                  {initials(p.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-bold">{p.name}</span>
                  {person?.id === p.id && (
                    <span className="block text-sm text-muted">Escolhida neste aparelho</span>
                  )}
                </span>
                <Icon name="arrowRight" className="text-muted" />
              </button>
            </li>
          ))}
        </ul>

        <Link
          to="/onboarding"
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line-strong bg-raised px-4 font-bold text-text no-underline hover:border-text"
        >
          <Icon name="plus" /> Adicionar uma pessoa
        </Link>

        <Callout tone="info" title="Sem senha">
          Qualquer pessoa que abrir este Larnape vê todas as pessoas daqui. Os dados ficam só neste
          computador.
        </Callout>
      </main>
    </div>
  );
}
