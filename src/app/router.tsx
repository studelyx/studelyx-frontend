import {
  createBrowserRouter,
  Link,
  Outlet,
  type RouteObject,
} from 'react-router';
import { ArrowRight } from 'lucide-react';

import PublicLayout from '../components/layout/PublicLayout';
import { AuthProvider } from '../contexts/AuthContext';
import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import VerifyEmailPage from '../pages/VerifyEmailPage';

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

// La sesión envuelve todas las rutas: así cualquier pantalla puede saber si
// hay sesión, y la sesión puede llevar a /login.
function AuthRoot() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

export const appRoutes: RouteObject[] = [
  {
    element: <AuthRoot />,
    children: [
      {
        path: '/',
        element: <PublicLayout />,
        children: [
          {
            index: true,
            element: <LandingPage />,
          },
          {
            path: 'registro',
            element: <RegisterPage />,
          },
          {
            path: 'login',
            element: <LoginPage />,
          },
          {
            // El backend arma los enlaces del correo con esta ruta exacta.
            path: 'verify-email',
            element: <VerifyEmailPage />,
          },
          {
            path: '*',
            element: <NotFoundPage />,
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
