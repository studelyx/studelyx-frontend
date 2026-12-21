import { useEffect, useState } from 'react';
import {
  ArrowRight,
  GraduationCap,
  Moon,
  Sun,
  Wallet,
} from 'lucide-react';
import { Link, Route, Routes } from 'react-router';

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
          <Wallet size={32} strokeWidth={1.8} />
          <GraduationCap size={19} className="brand-cap" />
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

        <div className="status-panel">
          <span className="status-dot" aria-hidden="true" />
          <span>
            Estructura inicial del frontend en desarrollo
          </span>
        </div>

        <div className="currency-list" aria-label="Monedas de Studelyx">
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
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="site-brand" to="/" aria-label="Studelyx - Inicio">
          <Wallet size={24} aria-hidden="true" />
          <span>studelyx</span>
        </Link>

        <button
          type="button"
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
        </button>
      </header>

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  );
}
