import { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import {
  Link,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from 'react-router';

import { LOGIN_PATH } from '../../app/paths';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../ui/Alert';
import Button from '../ui/Button';

type Theme = 'light' | 'dark';

const navigationLinks = [
  { label: 'Inicio', section: 'inicio' },
  { label: 'Funcionalidades', section: 'funcionalidades' },
  { label: 'Cómo funciona', section: 'como-funciona' },
  { label: 'Studelyx AI', section: 'asistente' },
  { label: 'Seguridad', section: 'seguridad' },
] as const;

type SectionId = (typeof navigationLinks)[number]['section'];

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

function getSectionHref(section: SectionId): string {
  return `/#${section}`;
}

export default function PublicLayout() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] =
    useState<SectionId | null>('inicio');

  const location = useLocation();
  const navigate = useNavigate();
  const { status, user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  // El ref bloquea el doble clic antes de que React vuelva a dibujar.
  const signingOutRef = useRef(false);
  const signedIn = status === 'authenticated';
  // Mientras se comprueba la sesión no se muestra ningún botón de sesión.
  const showSessionLinks = status === 'anonymous' || status === 'unavailable';

  // Persistencia del tema.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('studelyx-theme', theme);
  }, [theme]);

  // Cerrar el menú al cambiar de ubicación mediante
  // navegación normal o historial del navegador.
  useEffect(() => {
    setMenuOpen(false);
    setSignOutError('');
  }, [location.key]);

  // Identificación de la sección activa.
  useEffect(() => {
    if (location.pathname !== '/') {
      setActiveSection(null);
      return;
    }

    function updateActiveSection() {
      if (window.scrollY <= 80) {
        setActiveSection('inicio');
        return;
      }

      const detectionOffset = 160;
      let currentSection: SectionId = 'inicio';

      for (const link of navigationLinks) {
        const section = document.getElementById(link.section);

        if (
          section &&
          section.getBoundingClientRect().top <= detectionOffset
        ) {
          currentSection = link.section;
        }
      }

      setActiveSection(currentSection);
    }

    updateActiveSection();

    window.addEventListener('scroll', updateActiveSection, {
      passive: true,
    });

    window.addEventListener('resize', updateActiveSection);
    window.addEventListener('hashchange', updateActiveSection);

    return () => {
      window.removeEventListener('scroll', updateActiveSection);
      window.removeEventListener('resize', updateActiveSection);
      window.removeEventListener(
        'hashchange',
        updateActiveSection,
      );
    };
  }, [location.pathname, location.hash]);

  // Solo un 204 del servidor confirma el cierre. Si no responde, la sesión
  // sigue abierta y se avisa, sin decir que se cerró.
  async function handleSignOut() {
    if (signingOutRef.current) return;

    signingOutRef.current = true;
    setSigningOut(true);
    setSignOutError('');

    try {
      await signOut();
      setMenuOpen(false);
      void navigate(LOGIN_PATH);
    } catch {
      setSignOutError('No pudimos cerrar la sesión. Inténtalo de nuevo.');
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }

  function toggleTheme() {
    setTheme((current) =>
      current === 'dark' ? 'light' : 'dark',
    );
  }

  function isSectionActive(section: SectionId) {
    return (
      location.pathname === '/' &&
      activeSection === section
    );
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
              // El logo oscuro tiene el texto blanco para leerse sobre fondo oscuro.
              src={
                theme === 'dark'
                  ? '/brand/studelyx-logo-dark.webp'
                  : '/brand/studelyx-logo.webp'
              }
              alt="Studelyx, billetera para estudiantes"
              width={168}
              height={38}
            />
          </Link>

          {/* Navegación de escritorio */}
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-5 lg:flex"
          >
            {navigationLinks.map((link) => {
              const isActive = isSectionActive(link.section);

              return (
                <Link
                  key={link.section}
                  to={getSectionHref(link.section)}
                  aria-current={
                    isActive ? 'location' : undefined
                  }
                  className={`border-b-2 px-1 py-2 text-sm transition-colors ${
                    isActive
                      ? 'border-studelyx-primary font-bold text-app-text'
                      : 'border-transparent font-semibold text-app-muted hover:text-app-text'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {showSessionLinks && location.pathname !== LOGIN_PATH && (
              <Link
                to={LOGIN_PATH}
                className="hidden min-h-11 items-center justify-center gap-2 rounded-xl border border-app-muted/30 bg-app-surface px-4 py-2 text-sm font-bold transition-colors hover:border-studelyx-primary lg:inline-flex"
              >
                <LogIn size={18} aria-hidden="true" />
                Iniciar sesión
              </Link>
            )}

            {showSessionLinks && location.pathname !== '/registro' && (
              <Link
                to="/registro"
                className="hidden min-h-11 items-center justify-center rounded-xl bg-studelyx-primary px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-studelyx-mint xl:inline-flex"
              >
                Crear cuenta
              </Link>
            )}

            {signedIn && (
              <Button
                variant="secondary"
                size="sm"
                className="hidden! gap-2 lg:inline-flex!"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
              >
                <LogOut size={18} aria-hidden="true" />
                {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              className="theme-button lg:hidden!"
              onClick={() =>
                setMenuOpen((current) => !current)
              }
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

        {signOutError && (
          <div className="mx-auto max-w-6xl px-5 pb-3">
            <Alert tone="error">{signOutError}</Alert>
          </div>
        )}

        {/* Navegación móvil */}
        {menuOpen && (
          <nav
            id="public-mobile-nav"
            aria-label="Navegación móvil"
            className="border-t border-app-muted/15 bg-app-background px-5 py-4 lg:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-2">
              {navigationLinks.map((link) => {
                const isActive = isSectionActive(link.section);

                return (
                  <Link
                    key={link.section}
                    to={getSectionHref(link.section)}
                    aria-current={
                      isActive ? 'location' : undefined
                    }
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-lg border-l-2 px-3 py-3 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'border-studelyx-primary bg-app-surface text-app-text'
                        : 'border-transparent text-app-text hover:bg-app-surface'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {showSessionLinks && location.pathname !== LOGIN_PATH && (
                <Link
                  to={LOGIN_PATH}
                  onClick={() => setMenuOpen(false)}
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-app-muted/30 bg-app-surface px-4 py-3 text-sm font-bold transition-colors hover:border-studelyx-primary"
                >
                  <LogIn size={18} aria-hidden="true" />
                  Iniciar sesión
                </Link>
              )}

              {showSessionLinks && location.pathname !== '/registro' && (
                <Link
                  to="/registro"
                  onClick={() => setMenuOpen(false)}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-studelyx-primary px-4 py-3 text-sm font-bold text-black transition-colors hover:bg-studelyx-mint"
                >
                  Crear cuenta
                </Link>
              )}

              {signedIn && (
                <div className="mt-3 space-y-3 border-t border-app-muted/15 pt-4">
                  <p className="break-all text-sm text-app-muted">
                    Sesión iniciada como{' '}
                    <span className="font-bold text-app-text">
                      {user?.email}
                    </span>
                  </p>
                  <Button
                    variant="secondary"
                    className="w-full gap-2"
                    disabled={signingOut}
                    onClick={() => void handleSignOut()}
                  >
                    <LogOut size={18} aria-hidden="true" />
                    {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
                  </Button>
                </div>
              )}
            </div>
          </nav>
        )}
      </div>

      <Outlet />

      {/* Restauración centralizada del desplazamiento */}
      <ScrollRestoration />
    </div>
  );
}
