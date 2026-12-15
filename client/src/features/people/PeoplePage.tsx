/**
 * "Pessoas": the cast of this Larnape. On a production board each cast member
 * has a number; here each person is a plain strip with theirs. Choosing a person
 * is remembered on this device; "Adicionar uma pessoa" opens a new onboarding.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { Wordmark } from '../../components/brand/Brand.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { switchPerson, useAppState } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';

export function PeoplePage() {
  usePageTitle('Pessoas');
  const { t } = useI18n();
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
    <main id="conteudo" className="mx-auto max-w-xl space-y-8 px-4 py-10">
      <Wordmark />
      <PageHeader
        title={t('Pessoas neste Larnape')}
        lead={t(
          'Cada pessoa tem o próprio roteiro, ritmo e configurações. A escolha fica guardada neste aparelho.',
        )}
      />

      <ul className="grid gap-2" aria-label={t('Pessoas')}>
        {people.map((p, index) => (
          <li key={p.id}>
            <button
              type="button"
              disabled={opening !== null}
              onClick={() => void choose(p.id)}
              className="relative grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[3px] border border-black/10 bg-strip-plain py-2.5 pr-3 pl-5 text-left text-strip-ink transition-colors duration-150 hover:border-black/40"
            >
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 w-2 rounded-l-[3px] bg-tab-plain"
              />
              <span className="figures w-6 font-bold" aria-hidden>
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-lg font-bold">{p.name}</span>
                {person?.id === p.id && (
                  <span className="block text-sm text-strip-ink-muted">
                    {t('Escolhida neste aparelho')}
                  </span>
                )}
              </span>
              <Icon name="arrowRight" />
            </button>
          </li>
        ))}
      </ul>

      <Link
        to="/onboarding"
        className="inline-flex min-h-11 items-center gap-2 rounded-[4px] border border-line-strong bg-raised px-4 font-bold text-text no-underline hover:border-text"
      >
        <Icon name="plus" /> {t('Adicionar uma pessoa')}
      </Link>

      <Callout tone="info" title={t('Sem senha')}>
        {t(
          'Qualquer pessoa que abrir este Larnape vê todas as pessoas daqui. Os dados ficam só neste computador.',
        )}
      </Callout>
    </main>
  );
}
