import { Bot, LogOut, Moon, Sun, Wallet } from 'lucide-react';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';

import { useAuth } from '../../contexts/AuthContext';
import { useSignOut } from '../../features/auth/useSignOut';
import { getLogoSrc, useTheme } from '../../hooks/useTheme';
import Alert from '../ui/Alert';
import Button from '../ui/Button';

const sections = [
  { to: '/dashboard', label: 'Mi billetera', icon: Wallet },
  { to: '/chat', label: 'Asistente', icon: Bot },
] as const;

// Marco de las páginas con sesión. Solo enlaza a páginas que existen.
export default function PrivateLayout() {
  const { theme, toggleTheme } = useTheme();
  const { status } = useAuth();
  const { signOut, signingOut, error } = useSignOut();

  return (
    <div className="app-shell">
      <div className="sticky top-0 z-50 border-b border-app-muted/15 bg-app-background">
        <header className="site-header">
          <Link
            className="site-brand"
            to="/dashboard"
            aria-label="Studelyx - Mi billetera"
          >
            <img
              className="site-brand__logo"
              src={getLogoSrc(theme)}
              alt="Studelyx, billetera para estudiantes"
              width={168}
              height={38}
            />
          </Link>

          <div className="flex items-center gap-2">
            {status === 'authenticated' && (
              <Button
                variant="secondary"
                size="sm"
                className="gap-2"
                disabled={signingOut}
                onClick={() => void signOut()}
              >
                <LogOut size={18} aria-hidden="true" />
                {/* En pantallas chicas queda solo el ícono, con nombre accesible. */}
                <span className="sr-only sm:not-sr-only">
                  {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
                </span>
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              className="theme-button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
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

        {status === 'authenticated' && (
          <nav
            aria-label="Secciones"
            className="mx-auto flex max-w-6xl gap-2 px-5 pb-3"
          >
            {sections.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition-colors sm:flex-none sm:px-4 ${
                    isActive
                      ? 'border-studelyx-primary bg-app-surface text-app-text'
                      : 'border-transparent text-app-muted hover:text-app-text'
                  }`
                }
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        )}

        {error && (
          <div className="mx-auto max-w-6xl px-5 pb-3">
            <Alert tone="error">{error}</Alert>
          </div>
        )}
      </div>

      <Outlet />

      <ScrollRestoration />
    </div>
  );
}
