import { ArrowRight } from 'lucide-react';
import { Link, Route, Routes } from 'react-router';

import Card from '../components/ui/Card';
import PublicLayout from '../components/layout/PublicLayout';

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
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
