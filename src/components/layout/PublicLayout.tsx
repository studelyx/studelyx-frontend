import { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import {
  Link,
  Outlet,
  ScrollRestoration,
  useLocation,
} from 'react-router';

import Button from '../ui/Button';

type Theme = 'light' | 'dark';

const navigationLinks = [
  { label: 'Inicio', section: 'inicio' },
  { label: 'Funcionalidades', section: 'funcionalidades' },
  { label: 'Cómo funciona', section: 'como-funciona' },
  { label: 'Studelyx AI', section: 'asistente' },
  { label: 'Seguridad', section: 'seguridad' },
];

function getInitialTheme(): Theme {
  const storedTheme = localStorage.getItem('studelyx-theme');

  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme;
  }

  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }

  return 'light';
}

export default function PublicLayout() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('studelyx-theme', theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) =>
      current === 'dark' ? 'light' : 'dark',
    );
  }

  function getSectionHref(section: string) {
    return location.pathname === '/'
      ? `#${section}`
      : `/#${section}`;
  }

  return (
    <div className="app-shell">
      <div className="sticky top-0 z-50 border-b border-app-muted/15 bg-app-background">
        <header className="site-header">
          <Link
            className="site-brand"
            to="/"
            aria-label="Studelyx - Inicio"
            onClick={() => setMenuOpen(false)}
          >
            <img
              className="site-brand__logo"
              src="/brand/studelyx-logo.webp"
              alt="Studelyx, billetera para estudiantes"
              width={168}
              height={38}
            />
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-5 lg:flex"
          >
            {navigationLinks.map((link) => (
              <a
                key={link.section}
                href={getSectionHref(link.section)}
                className="text-sm font-semibold text-app-muted transition-colors hover:text-app-text"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {location.pathname !== '/registro' && (
              <Link
                to="/registro"
                className="hidden min-h-11 items-center justify-center rounded-xl bg-studelyx-primary px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-studelyx-mint xl:inline-flex"
              >
                Crear cuenta
              </Link>
            )}

            <Button
              variant="secondary"
              size="sm"
              className="theme-button lg:hidden!"
              onClick={() => setMenuOpen((current) => !current)}
              aria-label={
                menuOpen ? 'Cerrar menú' : 'Abrir menú'
              }
              aria-expanded={menuOpen}
              aria-controls="public-mobile-nav"
            >
              {menuOpen ? (
                <X size={20} aria-hidden="true" />
              ) : (
                <Menu size={20} aria-hidden="true" />
              )}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              className="theme-button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Cambiar a modo claro'
                  : 'Cambiar a modo oscuro'
              }
            >
              {theme === 'dark' ? (
                <Sun size={20} aria-hidden="true" />
              ) : (
                <Moon size={20} aria-hidden="true" />
              )}
            </Button>
          </div>
        </header>

        {menuOpen && (
          <nav
            id="public-mobile-nav"
            aria-label="Navegación móvil"
            className="border-t border-app-muted/15 bg-app-background px-5 py-4 lg:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-2">
              {navigationLinks.map((link) => (
                <a
                  key={link.section}
                  href={getSectionHref(link.section)}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-3 text-sm font-semibold text-app-text hover:bg-app-surface"
                >
                  {link.label}
                </a>
              ))}

              {location.pathname !== '/registro' && (
                <Link
                  to="/registro"
                  onClick={() => setMenuOpen(false)}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-studelyx-primary px-4 py-3 text-sm font-bold text-black"
                >
                  Crear cuenta
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>

      <Outlet />

      <ScrollRestoration />
    </div>
  );
}
