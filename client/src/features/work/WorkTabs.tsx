/**
 * The two things to do in the Trabalho, as tabs at the top of the page. They are
 * also its title: the one you are on is written large, so the form starts right
 * below (docs/adr/0023).
 */
import { NavLink } from 'react-router';
import { msg, useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';

const TABS = [
  { to: '/trabalho', label: msg('Criar chamado') },
  { to: '/trabalho/anotacoes', label: msg('Anotações') },
];

export function WorkTabs() {
  const { t } = useI18n();
  return (
    <nav aria-label={t('Abas do Trabalho')} className="border-b border-line-strong">
      <ul className="flex sm:gap-4">
        {TABS.map((tab) => (
          <li key={tab.to} className="flex-1 sm:flex-none">
            <NavLink
              to={tab.to}
              end
              className={({ isActive }) =>
                cn(
                  '-mb-px flex h-full min-h-14 items-center justify-center border-b-4 px-2 text-center font-display text-base leading-tight font-semibold tracking-tight no-underline transition-colors duration-150 sm:text-xl',
                  isActive
                    ? 'border-text text-text'
                    : 'border-transparent text-muted hover:border-line-strong hover:text-text',
                )
              }
            >
              {t(tab.label)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
