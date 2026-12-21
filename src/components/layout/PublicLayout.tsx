import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Link, Outlet } from 'react-router';

import Button from '../ui/Button';

type Theme = 'light' | 'dark';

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

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('studelyx-theme', theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) =>
      current === 'dark' ? 'light' : 'dark',
    );
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link
          className="site-brand"
          to="/"
          aria-label="Studelyx - Inicio"
        >
          <img
            className="site-brand__logo"
            src="/brand/studelyx-logo.webp"
            alt="Studelyx, billetera para estudiantes"
            width={168}
            height={38}
          />
        </Link>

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
      </header>

      <Outlet />
    </div>
  );
}
