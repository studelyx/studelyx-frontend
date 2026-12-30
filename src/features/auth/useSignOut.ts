import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { LOGIN_PATH } from '../../app/paths';
import { useAuth } from '../../contexts/AuthContext';

// Cierra la sesión desde un botón. Solo un 204 del servidor confirma el
// cierre: si no responde, la sesión sigue abierta y se avisa, sin decir que
// se cerró. Va a /login sin guardar la página anterior: quien cierra sesión
// a mano no quiere volver ahí al entrar de nuevo.
export function useSignOut() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  // El ref bloquea el doble clic antes de que React vuelva a dibujar.
  const signingOutRef = useRef(false);
  const clearError = useCallback(() => setError(''), []);

  async function handleSignOut(onDone?: () => void) {
    if (signingOutRef.current) return;

    signingOutRef.current = true;
    setSigningOut(true);
    setError('');

    try {
      await signOut();
      onDone?.();
      // "replace": volver atrás no regresa a una página de la sesión cerrada.
      void navigate(LOGIN_PATH, { replace: true });
    } catch {
      setError('No pudimos cerrar la sesión. Inténtalo de nuevo.');
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }

  return {
    signOut: handleSignOut,
    signingOut,
    error,
    clearError,
  };
}
