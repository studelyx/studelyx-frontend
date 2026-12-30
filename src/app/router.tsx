import { useEffect } from 'react';
import {
  createBrowserRouter,
  Link,
  Outlet,
  useLocation,
  useNavigate,
  type RouteObject,
} from 'react-router';
import { ArrowRight } from 'lucide-react';

import ProtectedRoute from '../components/auth/ProtectedRoute';
import PrivateLayout from '../components/layout/PrivateLayout';
import PublicLayout from '../components/layout/PublicLayout';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { ChatScope } from '../contexts/ChatContext';
import { LOGIN_PATH } from './paths';
import ChatPage from '../pages/ChatPage';
import DashboardPage from '../pages/DashboardPage';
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

// Si la sesión vence mientras se usa, lleva a /login y recuerda dónde estaba
// para volver después de entrar.
function SessionExpiredRedirect() {
  const { notice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (notice !== 'expired' || location.pathname === LOGIN_PATH) return;

    void navigate(LOGIN_PATH, {
      replace: true,
      state: { from: `${location.pathname}${location.search}` },
    });
    // Solo reacciona al aviso, no a cada cambio de ruta.
  }, [notice]);

  return null;
}

// La sesión envuelve todas las rutas: así cualquier pantalla puede saber si
// hay sesión, y la sesión puede llevar a /login.
function AuthRoot() {
  return (
    <AuthProvider>
      <SessionExpiredRedirect />
      <Outlet />
    </AuthProvider>
  );
}

export const appRoutes: RouteObject[] = [
  {
    element: <AuthRoot />,
    children: [
      {
        // Páginas con sesión: sin sesión llevan a /login.
        element: <PrivateLayout />,
        children: [
          {
            element: <ProtectedRoute />,
            children: [
              {
                // La conversación con Studelyx AI se comparte entre estas
                // páginas y se borra al cerrar sesión o cambiar de cuenta.
                element: <ChatScope />,
                children: [
                  {
                    path: 'dashboard',
                    element: <DashboardPage />,
                  },
                  {
                    path: 'chat',
                    element: <ChatPage />,
                  },
                ],
              },
            ],
          },
        ],
      },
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
