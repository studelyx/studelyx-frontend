import { Fragment } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { LOGIN_PATH } from '../../app/paths';
import { useAuth } from '../../contexts/AuthContext';
import LoadingScreen from '../feedback/LoadingScreen';
import Alert from '../ui/Alert';
import Button from '../ui/Button';

// Rutas que necesitan sesión. Nunca muestra contenido privado mientras se
// comprueba la sesión ni si no se pudo comprobar.
export default function ProtectedRoute() {
  const { status, user, notice, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingScreen message="Comprobando tu sesión…" />;
  }

  // No se pudo comprobar (red o servicio): no es una sesión cerrada.
  if (status === 'unavailable') {
    return (
      <main className="page-container">
        <section className="mx-auto max-w-md space-y-4 py-16">
          <h1 className="text-2xl font-extrabold">
            No pudimos comprobar tu sesión
          </h1>
          <Alert>
            Revisa tu conexión. Tu sesión no se cerró: vuelve a intentarlo en
            unos segundos.
          </Alert>
          <Button onClick={retry}>Reintentar</Button>
        </section>
      </main>
    );
  }

  if (status !== 'authenticated' || !user) {
    // Quien cerró sesión a mano no vuelve a esta página al entrar de nuevo.
    const closedByUser =
      notice === 'signed-out' || notice === 'logout-unconfirmed';

    return (
      <Navigate
        to={LOGIN_PATH}
        replace
        state={
          closedByUser
            ? undefined
            : { from: `${location.pathname}${location.search}` }
        }
      />
    );
  }

  // La key descarta todo lo de la cuenta anterior si cambia el usuario.
  return (
    <Fragment key={user.id}>
      <Outlet />
    </Fragment>
  );
}
