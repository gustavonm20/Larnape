/**
 * Layout of the app after the onboarding: skip link, side menu, header with
 * theme, sound and shortcuts, and the page itself.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { NAV_ITEMS } from './navigation.ts';
import { useOpenShortcuts } from './shortcuts.tsx';
import { Wordmark } from '../components/brand/Brand.tsx';
import { IconButton } from '../components/ui/Button.tsx';
import { Icon } from '../components/ui/Icon.tsx';
import { useActivePerson, useSaveSettings } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { resolvedTheme } from '../lib/preferences.ts';

function HeaderActions() {
  const person = useActivePerson();
  const save = useSaveSettings();
  const openShortcuts = useOpenShortcuts();
  if (!person) return null;
  const { settings } = person;
  const isDark = resolvedTheme(settings.theme) === 'dark';

  return (
    <div className="flex shrink-0 items-center gap-1">
      {/* On a phone only the icon shows; the name stays in the accessible label. */}
      <Link
        to="/pessoas"
        aria-label={`${person.name}: trocar de pessoa`}
        title="Trocar de pessoa"
        className="inline-flex min-h-11 min-w-11 max-w-[12rem] items-center justify-center gap-2 rounded-md px-2 text-sm font-bold text-text no-underline hover:bg-raised sm:mr-1"
      >
        <Icon name="users" />
        <span className="hidden truncate sm:inline">{person.name}</span>
      </Link>
      <IconButton
        icon={isDark ? 'sun' : 'moon'}
        label={isDark ? 'Usar o tema claro' : 'Usar o tema escuro'}
        onClick={() => save.mutate({ ...settings, theme: isDark ? 'light' : 'dark' })}
      />
      <IconButton
        icon={settings.sound ? 'volume' : 'mute'}
        label={settings.sound ? 'Desligar os sons' : 'Ligar os sons'}
        aria-pressed={!settings.sound}
        onClick={() => save.mutate({ ...settings, sound: !settings.sound })}
      />
      {/* Keyboard shortcuts do not help on a touch screen; "?" still opens them. */}
      <span className="hidden sm:contents">
        <IconButton icon="keyboard" label="Atalhos do teclado (?)" onClick={openShortcuts} />
      </span>
    </div>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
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
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>

      <aside
        className={cn(
          'border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r',
          menuOpen ? 'block border-b' : 'hidden',
        )}
        id="menu-principal"
      >
        <div className="hidden px-5 pt-6 pb-4 lg:block">
          <Link to="/" className="text-text no-underline" aria-label="Larnape, ir para o Início">
            <Wordmark />
          </Link>
        </div>
        <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 no-underline transition-colors duration-150',
                      isActive
                        ? 'bg-raised text-text shadow-card'
                        : 'text-muted hover:bg-raised hover:text-text',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        name={item.icon}
                        className={isActive ? 'text-accent-text' : undefined}
                      />
                      <span className="leading-tight">
                        <span className="block font-bold">{item.label}</span>
                        <span className="block text-xs text-subtle">{item.plain}</span>
                      </span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line px-5 py-4 text-xs text-subtle">
          <Link to="/styleguide" className="text-subtle">
            Styleguide (interno)
          </Link>
          <p className="mt-1">Tudo fica no seu PC. Nenhuma telemetria.</p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-bg/90 px-3 py-2 backdrop-blur sm:px-4 lg:px-8">
          {/* On narrow screens with large text, the wordmark is cut before the page overflows. */}
          <div className="flex min-w-0 items-center gap-2 overflow-hidden lg:hidden">
            <IconButton
              icon={menuOpen ? 'close' : 'menu'}
              label={menuOpen ? 'Fechar o menu' : 'Abrir o menu'}
              aria-expanded={menuOpen}
              aria-controls="menu-principal"
              onClick={() => setMenuOpen((open) => !open)}
            />
            <Link to="/" className="text-text no-underline" aria-label="Larnape, ir para o Início">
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
          className="mx-auto w-full max-w-6xl px-4 py-8 outline-none lg:px-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
