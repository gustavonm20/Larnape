/**
 * Layout of the app after the onboarding (docs/adr/0017).
 * - Computer: a rail on the left with the whole menu, like the channel list of
 *   a TV guide.
 * - Phone: a tab bar at the bottom, within reach of the thumb, with the four main
 *   screens and "Mais" for the rest.
 * Focus moves to the new page after each navigation, so screen readers announce it.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { NAV_ITEMS, PHONE_TABS } from './navigation.ts';
import { useOpenShortcuts } from './shortcuts.tsx';
import { Wordmark } from '../components/brand/Brand.tsx';
import { IconButton } from '../components/ui/Button.tsx';
import { Dialog } from '../components/ui/Dialog.tsx';
import { Icon } from '../components/ui/Icon.tsx';
import { useI18n } from '../i18n/index.tsx';
import { useActivePerson, useSaveSettings } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { resolvedTheme } from '../lib/preferences.ts';

function HeaderActions() {
  const person = useActivePerson();
  const save = useSaveSettings();
  const openShortcuts = useOpenShortcuts();
  const { t } = useI18n();
  if (!person) return null;
  const { settings } = person;
  const isDark = resolvedTheme(settings.theme) === 'dark';

  return (
    <div className="flex shrink-0 items-center gap-1">
      {/* On a phone only the icon shows; the name stays in the accessible label. */}
      <Link
        to="/pessoas"
        aria-label={t('{name}: trocar de pessoa', { name: person.name })}
        title={t('Trocar de pessoa')}
        className="inline-flex min-h-11 max-w-[12rem] min-w-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-bold text-text no-underline hover:bg-raised sm:mr-1 sm:border sm:border-line"
      >
        <Icon name="users" />
        <span className="hidden truncate sm:inline">{person.name}</span>
      </Link>
      <IconButton
        icon={isDark ? 'sun' : 'moon'}
        label={isDark ? t('Usar o tema claro') : t('Usar o tema escuro')}
        onClick={() => save.mutate({ ...settings, theme: isDark ? 'light' : 'dark' })}
      />
      <IconButton
        icon={settings.sound ? 'volume' : 'mute'}
        label={settings.sound ? t('Desligar os sons') : t('Ligar os sons')}
        aria-pressed={!settings.sound}
        onClick={() => save.mutate({ ...settings, sound: !settings.sound })}
      />
      {/* Keyboard shortcuts do not help on a touch screen; "?" still opens them. */}
      <span className="hidden sm:contents">
        <IconButton icon="keyboard" label={t('Atalhos do teclado (?)')} onClick={openShortcuts} />
      </span>
    </div>
  );
}

function RailLink({
  item,
  onNavigate,
}: {
  item: (typeof NAV_ITEMS)[number];
  onNavigate?: () => void;
}) {
  const { t } = useI18n();
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-12 items-center gap-3 rounded-[var(--radius-row)] py-1.5 pr-3 pl-1.5 no-underline transition-colors duration-150',
          isActive ? 'bg-raised text-text' : 'text-muted hover:bg-raised hover:text-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* The screen you are on has its icon lit, like the selected channel. */}
          <span
            aria-hidden
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-150',
              isActive ? 'bg-text text-bg' : 'text-muted',
            )}
          >
            <Icon name={item.icon} />
          </span>
          <span className="leading-tight">
            <span className="block font-bold">{t(item.label)}</span>
            <span className="block text-xs text-subtle">{t(item.plain)}</span>
          </span>
        </>
      )}
    </NavLink>
  );
}

function PhoneTabBar({ onMore }: { onMore: () => void }) {
  const { t } = useI18n();
  const tabs = NAV_ITEMS.filter((item) => (PHONE_TABS as readonly string[]).includes(item.to));
  return (
    <nav
      aria-label={t('Atalhos principais')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-bold no-underline',
                  isActive ? 'text-text' : 'text-muted',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      'flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150',
                      isActive ? 'bg-text text-bg' : undefined,
                    )}
                  >
                    <Icon name={item.icon} />
                  </span>
                  <span className="max-w-full truncate">{t(item.label)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onMore}
            className="flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-xs font-bold text-muted"
          >
            <span aria-hidden className="flex h-8 w-14 items-center justify-center">
              <Icon name="menu" />
            </span>
            {t('Mais')}
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const mainRef = useRef<HTMLElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const previousPath = useRef(pathname);

  // After a navigation, focus moves to the new page, so screen readers announce it.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo({ top: 0 });
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-full bg-accent px-5 py-2.5 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('Pular para o conteúdo')}
      </a>

      <aside className="hidden border-r border-line bg-sunken lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="px-5 pt-7 pb-6">
          <Link
            to="/"
            className="text-text no-underline"
            aria-label={t('Larnape, ir para o Início')}
          >
            <Wordmark />
          </Link>
        </div>
        <nav aria-label={t('Principal')} className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <RailLink item={item} />
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line px-5 py-4 text-xs text-subtle">
          <Link to="/styleguide" className="text-subtle">
            {t('Styleguide (interno)')}
          </Link>
          <p className="mt-1">{t('Tudo fica no seu computador. Nenhuma telemetria.')}</p>
        </div>
      </aside>

      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-bg/95 px-3 py-2 sm:px-4 lg:px-10">
          {/* On narrow screens with large text, the wordmark is cut before the page overflows. */}
          <div className="flex min-w-0 items-center overflow-hidden lg:hidden">
            <Link
              to="/"
              className="text-text no-underline"
              aria-label={t('Larnape, ir para o Início')}
            >
              <Wordmark className="text-lg" />
            </Link>
          </div>
          <span className="hidden lg:block" />
          <HeaderActions />
        </header>

        <main
          id="conteudo"
          ref={mainRef}
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl px-4 pt-4 pb-12 outline-none sm:pt-6 lg:px-10"
        >
          <Outlet />
        </main>
      </div>

      <PhoneTabBar onMore={() => setMoreOpen(true)} />
      <Dialog open={moreOpen} onOpenChange={setMoreOpen} title={t('Menu')}>
        <nav aria-label={t('Principal')}>
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <RailLink item={item} onNavigate={() => setMoreOpen(false)} />
              </li>
            ))}
          </ul>
        </nav>
      </Dialog>
    </div>
  );
}
