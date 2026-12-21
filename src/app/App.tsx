import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Moon,
  Sun,
} from 'lucide-react';
import { Link, Route, Routes } from 'react-router';

import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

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

function HomePage() {
  return (
    <main className="page-container">
      <section className="welcome-panel">
        <div className="brand-icon" aria-hidden="true">
          <img
            className="brand-icon__image"
            src="/brand/studelyx-icon.webp"
            alt=""
            width={76}
            height={76}
          />
        </div>

        <span className="eyebrow">
          Billetera para estudiantes
        </span>

        <h1>
          Aprende a manejar tu dinero.
          <span className="accent-text"> A tu manera.</span>
        </h1>

        <p className="welcome-description">
          Una billetera multimoneda diseñada para acompañarte
          en cada etapa de tu vida estudiantil.
        </p>

        <Card className="status-panel">
          <span className="status-dot" aria-hidden="true" />
          <span>
            Estructura inicial del frontend en desarrollo
          </span>
        </Card>

        <div
          className="currency-list"
          aria-label="Monedas de Studelyx"
        >
          <span>USD</span>
          <span>PEN</span>
          <span>ARS</span>
          <span>COP</span>
        </div>

        <p className="simulation-note">
          Studelyx es un entorno educativo. No utiliza dinero real.
        </p>
      </section>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main className="page-container">
      <section className="welcome-panel">
        <span className="eyebrow">Error 404</span>

        <h1>Página no encontrada</h1>

        <p className="welcome-description">
          La dirección que intentaste visitar no está disponible.
        </p>

        <Link className="home-link" to="/">
          Volver al inicio
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}

export default function App() {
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

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  );
}
