/**
 * Layout of the app after the onboarding (docs/adr/0017).
 * - The header always shows the mode, Estudo | Trabalho, written as text and in
 *   the center. The Modo Trabalho has its own menu, a one-color logo and a discreet tab.
 * - Computer: a rail on the left with the whole menu, like the channel list of
 *   a TV guide.
 * - Phone: a tab bar at the bottom, within reach of the thumb, with the four main
 *   screens and "Mais" for the rest (theme and sound included).
 * - The main screens of both modes end with the report of the day (docs/adr/0023).
 * Focus moves to the new page after each navigation, so screen readers announce it.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { ModeProvider, WORK_HOME, isWorkPath, useMode, type AppMode } from './mode.tsx';
import { NAV_ITEMS, PHONE_TABS, WORK_NAV_ITEMS, type NavItem } from './navigation.ts';
import { useOpenShortcuts } from './shortcuts.tsx';
import { Wordmark, monoFaviconHref } from '../components/brand/Brand.tsx';
import { DayReport } from '../features/report/DayReport.tsx';
import { useQuickNoteShortcut } from '../features/work/QuickNote.tsx';
import { Button, IconButton } from '../components/ui/Button.tsx';
import { Dialog } from '../components/ui/Dialog.tsx';
import { Icon } from '../components/ui/Icon.tsx';
import { useI18n } from '../i18n/index.tsx';
import { useActivePerson, useSaveSettings } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { resolvedTheme } from '../lib/preferences.ts';

/** Theme and sound: what they are now and how to change them. */
function useQuickToggles() {
  const person = useActivePerson();
  const save = useSaveSettings();
  const { mode } = useMode();
  const { t } = useI18n();
  if (!person) return [];
  const { settings } = person;
  const isDark = resolvedTheme(settings.theme) === 'dark';
  return [
    {
      icon: isDark ? ('sun' as const) : ('moon' as const),
      label: isDark ? t('Usar o tema claro') : t('Usar o tema escuro'),
      onClick: () => save.mutate({ ...settings, theme: isDark ? 'light' : 'dark' }),
    },
    // The Modo Trabalho makes no sound, so it has no sound toggle.
    ...(mode === 'study'
      ? [
          {
            icon: settings.sound ? ('volume' as const) : ('mute' as const),
            label: settings.sound ? t('Desligar os sons') : t('Ligar os sons'),
            onClick: () => save.mutate({ ...settings, sound: !settings.sound }),
          },
        ]
      : []),
  ];
}

function HeaderActions() {
  const person = useActivePerson();
  const toggles = useQuickToggles();
  const openShortcuts = useOpenShortcuts();
  const { t } = useI18n();
  if (!person) return null;

  return (
    <div className="flex min-w-0 items-center justify-end gap-1">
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
      {/* On a phone these are in "Mais": the mode switch keeps the center of the bar. */}
      <span className="hidden sm:contents">
        {toggles.map((toggle) => (
          <IconButton key={toggle.icon} {...toggle} />
        ))}
      </span>
      {/* Keyboard shortcuts do not help on a touch screen; "?" still opens them. */}
      <span className="hidden sm:contents">
        <IconButton icon="keyboard" label={t('Atalhos do teclado (?)')} onClick={openShortcuts} />
      </span>
    </div>
  );
}

/** Estudo | Trabalho, always visible, with the mode written (never color alone). */
function ModeSwitch() {
  const { mode, setMode } = useMode();
  const navigate = useNavigate();
  const { t } = useI18n();
  const options: Array<{ value: AppMode; label: string }> = [
    { value: 'study', label: t('Estudo') },
    { value: 'work', label: t('Trabalho') },
  ];
  return (
    <div
      role="group"
      aria-label={t('Modo')}
      className="flex shrink-0 rounded-full border border-line-strong p-0.5"
    >
      {options.map((option) => {
        const active = mode === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (active) return;
              setMode(option.value);
              void navigate(option.value === 'work' ? WORK_HOME : '/');
            }}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors duration-150 sm:min-w-32 sm:justify-center sm:px-5 sm:text-base',
              active ? 'bg-text text-bg' : 'text-muted hover:text-text',
            )}
          >
            {active && <Icon name="check" size={16} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

const isHome = (to: string) => to === '/' || to === WORK_HOME;

function RailLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const { t } = useI18n();
  return (
    <NavLink
      to={item.to}
      end={isHome(item.to)}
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

function PhoneTab({ item }: { item: NavItem }) {
  const { t } = useI18n();
  return (
    <NavLink
      to={item.to}
      end={isHome(item.to)}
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
          <span className="max-w-full truncate">{t(item.short ?? item.label)}</span>
        </>
      )}
    </NavLink>
  );
}

function PhoneTabBar({ onMore }: { onMore: () => void }) {
  const { t } = useI18n();
  const { mode } = useMode();
  const tabs =
    mode === 'work'
      ? WORK_NAV_ITEMS.filter((item) => isWorkPath(item.to))
      : NAV_ITEMS.filter((item) => (PHONE_TABS as readonly string[]).includes(item.to));
  return (
    <nav
      aria-label={t('Atalhos principais')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className={cn('grid', mode === 'work' ? 'grid-cols-3' : 'grid-cols-5')}>
        {tabs.map((item) => (
          <li key={item.to}>
            <PhoneTab item={item} />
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

/** The main screens of each mode, which end with the report of the day. */
function reportMode(pathname: string): AppMode | null {
  if (['/', '/ingles', '/ensaios'].includes(pathname) || pathname.startsWith('/temas/')) {
    return 'study';
  }
  const work = [WORK_HOME, `${WORK_HOME}/anotacoes`, `${WORK_HOME}/chamados`];
  return work.includes(pathname) ? 'work' : null;
}

export function AppShell() {
  return (
    <ModeProvider>
      <Shell />
    </ModeProvider>
  );
}

/** The discreet tab of the Modo Trabalho: the symbol in one color (idea §3). */
function useModeFavicon(mode: AppMode) {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    link.href = mode === 'work' ? monoFaviconHref() : '/favicon.svg';
  }, [mode]);
}

function Shell() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const { mode } = useMode();
  const mainRef = useRef<HTMLElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const previousPath = useRef(pathname);
  const items = mode === 'work' ? WORK_NAV_ITEMS : NAV_ITEMS;
  const homePath = mode === 'work' ? WORK_HOME : '/';
  const report = reportMode(pathname);
  const toggles = useQuickToggles();
  useModeFavicon(mode);

  // After a navigation, focus moves to the new page, so screen readers announce it.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo({ top: 0 });
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  useQuickNoteShortcut(mode === 'work');

  // The app opens on the home of the mode this device remembers.
  if (pathname === '/' && mode === 'work') return <Navigate to={WORK_HOME} replace />;

  return (
    <>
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
              to={homePath}
              className="text-text no-underline"
              aria-label={t('Larnape, ir para o Início')}
            >
              <Wordmark mono={mode === 'work'} />
            </Link>
          </div>
          <nav aria-label={t('Principal')} className="flex-1 overflow-y-auto px-3 py-2">
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <RailLink item={item} />
                </li>
              ))}
            </ul>
          </nav>
          <div className="border-t border-line px-5 py-4 text-xs text-subtle">
            {mode === 'study' && (
              <span className="flex flex-wrap gap-x-4">
                <Link to="/em-breve" className="text-subtle">
                  {t('Em breve')}
                </Link>
                <Link to="/styleguide" className="text-subtle">
                  {t('Styleguide (interno)')}
                </Link>
              </span>
            )}
            <p className="mt-1">
              {mode === 'work'
                ? t('Anotações e chamados ficam só nos seus aparelhos.')
                : t('Tudo fica no seu computador. Nenhuma telemetria.')}
            </p>
          </div>
        </aside>

        <div className="min-w-0 pb-24 lg:pb-0">
          {/* Equal sides, so the mode switch stays in the middle whatever they hold. */}
          <header className="sticky top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 bg-bg/95 px-3 py-2 sm:px-4 lg:px-10">
            <div className="flex min-w-0 items-center">
              {/* On a phone only the symbol shows, to leave room for the mode switch. */}
              <Link
                to={homePath}
                className="flex min-h-11 min-w-11 shrink-0 items-center text-text no-underline lg:hidden"
                aria-label={t('Larnape, ir para o Início')}
              >
                <Wordmark className="text-lg sm:hidden" symbolOnly mono={mode === 'work'} />
                <Wordmark className="hidden text-lg sm:block" mono={mode === 'work'} />
              </Link>
            </div>
            <ModeSwitch />
            <HeaderActions />
          </header>

          <main
            id="conteudo"
            ref={mainRef}
            tabIndex={-1}
            className="mx-auto w-full max-w-5xl px-4 pt-4 pb-12 outline-none sm:pt-6 lg:px-10"
          >
            <Outlet />
            {report && <DayReport mode={report} />}
          </main>
        </div>

        <PhoneTabBar onMore={() => setMoreOpen(true)} />
        <Dialog open={moreOpen} onOpenChange={setMoreOpen} title={t('Menu')}>
          <nav aria-label={t('Principal')}>
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <RailLink item={item} onNavigate={() => setMoreOpen(false)} />
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-4 grid gap-2 border-t border-line pt-4 sm:hidden">
            {toggles.map((toggle) => (
              <Button
                key={toggle.icon}
                variant="secondary"
                icon={toggle.icon}
                onClick={toggle.onClick}
              >
                {toggle.label}
              </Button>
            ))}
          </div>
        </Dialog>
      </div>
    </>
  );
}
