import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { isApiConfigured } from '../features/auth/auth.service';
import type { UserSelf } from '../features/auth/auth.types';
import {
  discardSession,
  login,
  logout,
  restoreSession,
  SessionChangedError,
  subscribeToSession,
} from '../features/auth/session';

export type AuthStatus =
  // Comprobando si hay sesión (al cargar o tras un aviso de otra pestaña).
  | 'loading'
  | 'authenticated'
  | 'anonymous'
  // No se pudo comprobar (red o servicio): no se echa a nadie.
  | 'unavailable';

// Motivo por el que se terminó la sesión, para avisarlo en /login.
export type SessionNotice =
  | 'expired'
  | 'signed-out'
  | 'logout-unconfirmed'
  | 'password-reset';

interface AuthState {
  status: AuthStatus;
  user: UserSelf | null;
  notice: SessionNotice | null;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<UserSelf>;
  signOut: () => Promise<void>;
  // Tras cambiar la contraseña: deja este navegador sin sesión.
  discardAfterPasswordReset: () => void;
  retry: () => void;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    status: isApiConfigured() ? 'loading' : 'anonymous',
    user: null,
    notice: null,
  }));
  // Cada comprobación tiene un número: una respuesta vieja no pisa a una nueva.
  const checkRef = useRef(0);
  // Hay una comprobación esperando respuesta.
  const checkingRef = useRef(false);
  const statusRef = useRef(state.status);
  statusRef.current = state.status;

  const check = useCallback(() => {
    const mine = ++checkRef.current;
    checkingRef.current = true;
    // Mientras se comprueba no se muestra ningún usuario: así nunca aparece
    // el nombre de una cuenta con los datos de otra.
    setState((current) => ({ ...current, status: 'loading', user: null }));

    restoreSession().then(
      (user) => {
        if (checkRef.current !== mine) return;
        checkingRef.current = false;
        setState((current) => ({
          ...current,
          status: user ? 'authenticated' : 'anonymous',
          user,
        }));
      },
      (error: unknown) => {
        if (checkRef.current !== mine) return;
        // Un login, logout o aviso más nuevo ya se encarga del estado. La
        // comprobación sigue pendiente por si ese login termina fallando.
        if (error instanceof SessionChangedError) return;
        checkingRef.current = false;
        setState((current) => ({
          ...current,
          status: 'unavailable',
          user: null,
        }));
      },
    );
  }, []);

  useEffect(() => {
    if (!isApiConfigured()) return;

    // En StrictMode este efecto corre dos veces: restoreSession comparte el
    // mismo pedido, así que igual sale un solo refresh.
    check();

    const unsubscribe = subscribeToSession((event) => {
      if (event.type === 'changed') {
        check();
        return;
      }

      checkRef.current += 1;
      checkingRef.current = false;
      // "Tu sesión terminó" solo tiene sentido si había una sesión abierta.
      const hadSession = statusRef.current === 'authenticated';
      setState({
        status: 'anonymous',
        user: null,
        notice: hadSession ? 'expired' : null,
      });
    });

    return () => {
      checkRef.current += 1;
      unsubscribe();
    };
  }, [check]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      let user: UserSelf;

      try {
        user = await login(email, password);
      } catch (error) {
        // El login descartó una comprobación en curso: se vuelve a hacer
        // para no quedar cargando.
        if (checkingRef.current) check();
        throw error;
      }

      checkRef.current += 1;
      checkingRef.current = false;
      setState({ status: 'authenticated', user, notice: null });
      return user;
    },
    [check],
  );

  // Si el servidor no confirma el cierre (red, 5xx), el error sube y la
  // sesión sigue abierta: la pantalla avisa que no se pudo cerrar.
  const signOut = useCallback(async () => {
    const { confirmed } = await logout();
    checkRef.current += 1;
    checkingRef.current = false;
    setState({
      status: 'anonymous',
      user: null,
      notice: confirmed ? 'signed-out' : 'logout-unconfirmed',
    });
  }, []);

  const discardAfterPasswordReset = useCallback(() => {
    discardSession();
    checkRef.current += 1;
    checkingRef.current = false;
    setState({ status: 'anonymous', user: null, notice: 'password-reset' });
  }, []);

  const clearNotice = useCallback(() => {
    setState((current) =>
      current.notice ? { ...current, notice: null } : current,
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signIn,
      signOut,
      discardAfterPasswordReset,
      retry: check,
      clearNotice,
    }),
    [state, signIn, signOut, discardAfterPasswordReset, check, clearNotice],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth necesita estar dentro de AuthProvider.');
  return value;
}
