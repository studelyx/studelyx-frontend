import {
  ApiError,
  apiRequest,
  type ApiRequestOptions,
} from '../../services/api-client';
import { isApiConfigured } from './auth.service';
import type { ApiData, LoginData, SessionData, UserSelf } from './auth.types';

/*
 * Sesión del usuario.
 *
 * - La llave de acceso (access token) vive solo en esta variable: nunca en
 *   localStorage ni sessionStorage. Al recargar la página se pierde y se
 *   pide otra con la cookie de renovación, que JavaScript no puede leer.
 * - Login, renovación y logout esperan su turno: nunca corren dos a la vez,
 *   ni en esta pestaña ni entre pestañas. Usar dos veces la misma cookie de
 *   renovación hace que el backend cierre la sesión entera.
 * - Cada login, logout o cambio avisado por otra pestaña abre una "época"
 *   nueva. Una respuesta que llega de una época anterior se descarta, para
 *   no volver a guardar una llave vieja.
 */

export type SessionEvent =
  // La sesión terminó mientras se usaba (por ejemplo, venció).
  | { type: 'ended' }
  // Otra pestaña inició o cerró sesión, o cambió la cuenta: hay que volver
  // a comprobar quién es el usuario.
  | { type: 'changed' };

// La respuesta pertenece a una sesión que ya no es la actual.
export class SessionChangedError extends Error {
  constructor() {
    super('La sesión cambió mientras se esperaba la respuesta.');
    this.name = 'SessionChangedError';
  }
}

const LOCK_NAME = 'studelyx-auth-session';
// Si el servidor no responde en este tiempo, el pedido se cancela y el turno
// queda libre: un pedido colgado no puede bloquear a las demás pestañas.
export const SESSION_TIMEOUT_MS = 20_000;
const TIMED_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/me',
  '/auth/logout',
]);
const CHANNEL_NAME = 'studelyx-auth';

// Códigos con los que el backend da la sesión por terminada.
const SESSION_ENDED_CODES = new Set([
  'UNAUTHORIZED',
  'ACCOUNT_DISABLED',
  'EMAIL_NOT_VERIFIED',
]);

let accessToken: string | null = null;
let knownUserId: string | null = null;
let epoch = 0;
let refreshInFlight: Promise<string> | null = null;
let restoreInFlight: Promise<UserSelf | null> | null = null;
let turnTail: Promise<unknown> = Promise.resolve();
let channel: BroadcastChannel | null | undefined;
const listeners = new Set<(event: SessionEvent) => void>();

export function isSessionEndedError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.kind === 'http' &&
    SESSION_ENDED_CODES.has(error.code)
  );
}

function isUnauthorized(error: unknown): boolean {
  return (
    error instanceof ApiError && error.kind === 'http' && error.status === 401
  );
}

export function hasAccessToken(): boolean {
  return accessToken !== null;
}

// --- Pedidos con límite de tiempo ------------------------------------------

// Al vencer se cancela el pedido y se responde como error de red. Para un
// refresh eso es un resultado incierto: no se reintenta y no cierra la sesión.
function send<T>(
  path: `/${string}`,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (!TIMED_PATHS.has(path)) return apiRequest<T>(path, options);

  const controller = new AbortController();
  const outer = options.signal;
  const cancel = () => controller.abort();
  if (outer?.aborted) cancel();
  outer?.addEventListener('abort', cancel, { once: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  // Responde aunque el pedido no reaccione a la cancelación.
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(
        new ApiError({
          kind: 'network',
          code: 'NETWORK_ERROR',
          message: 'El servidor tardó demasiado en responder.',
        }),
      );
    }, SESSION_TIMEOUT_MS);
  });

  return Promise.race([
    apiRequest<T>(path, { ...options, signal: controller.signal }),
    expired,
  ]).finally(() => {
    clearTimeout(timer);
    outer?.removeEventListener('abort', cancel);
  });
}

// --- Turno compartido -------------------------------------------------------

function hasLocks(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.locks?.request === 'function'
  );
}

// La cola local ordena las tareas de esta pestaña. navigator.locks, si existe,
// ordena además entre pestañas. Sin él, se mantiene la protección local.
function withSessionTurn<T>(task: () => Promise<T>): Promise<T> {
  const run = () =>
    hasLocks() ? navigator.locks.request(LOCK_NAME, () => task()) : task();
  const result = turnTail.then(run, run);
  turnTail = result.catch(() => undefined);
  return result;
}

// --- Avisos -----------------------------------------------------------------

function emit(event: SessionEvent) {
  for (const listener of listeners) listener(event);
}

function getChannel(): BroadcastChannel | null {
  if (channel === undefined) {
    channel =
      typeof BroadcastChannel === 'function'
        ? new BroadcastChannel(CHANNEL_NAME)
        : null;

    if (channel) {
      channel.onmessage = (message: MessageEvent<unknown>) => {
        const type = (message.data as { type?: unknown } | null)?.type;
        if (type === 'signed-in' || type === 'signed-out') markChanged();
      };
    }
  }

  return channel;
}

// Por el canal solo viaja el tipo de aviso: nunca llaves ni datos personales.
function broadcast(type: 'signed-in' | 'signed-out') {
  getChannel()?.postMessage({ type });
}

export function subscribeToSession(
  listener: (event: SessionEvent) => void,
): () => void {
  getChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// --- Estado -----------------------------------------------------------------

// Abre una época nueva: lo que estaba en curso ya no puede guardar nada.
function startNewEpoch(): number {
  epoch += 1;
  refreshInFlight = null;
  restoreInFlight = null;
  return epoch;
}

function clearLocalSession() {
  accessToken = null;
  knownUserId = null;
}

function markChanged() {
  startNewEpoch();
  clearLocalSession();
  emit({ type: 'changed' });
}

function endSession() {
  startNewEpoch();
  clearLocalSession();
  broadcast('signed-out');
  emit({ type: 'ended' });
}

// --- Operaciones ------------------------------------------------------------

export function login(email: string, password: string): Promise<UserSelf> {
  const mine = startNewEpoch();

  return withSessionTurn(async () => {
    const response = await send<ApiData<LoginData>>('/auth/login', {
      method: 'POST',
      body: { email, password },
      includeCredentials: true,
    });

    if (epoch !== mine) throw new SessionChangedError();

    accessToken = response.data.accessToken;
    knownUserId = response.data.user.id;
    broadcast('signed-in');
    return response.data.user;
  });
}

// Pide una llave nueva con la cookie. Si ya hay un pedido en curso en esta
// pestaña, todos esperan ese mismo. Un resultado incierto (red, 5xx) no se
// reintenta solo: el error sube a quien lo pidió.
export function refreshSession(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;

  const mine = epoch;
  const request = withSessionTurn(async () => {
    const response = await send<ApiData<SessionData>>('/auth/refresh', {
      method: 'POST',
      includeCredentials: true,
    });

    if (epoch !== mine) throw new SessionChangedError();

    accessToken = response.data.accessToken;
    return response.data.accessToken;
  });

  refreshInFlight = request;
  const release = () => {
    if (refreshInFlight === request) refreshInFlight = null;
  };
  request.then(release, release);

  return request;
}

// Renueva para una llamada privada y comprueba que la cookie siga siendo de la
// misma cuenta: si otra pestaña entró con otra, no se mezclan los datos.
async function renewForRequest(path: string): Promise<string> {
  let token: string;

  try {
    token = await refreshSession();
  } catch (error) {
    if (isSessionEndedError(error)) endSession();
    throw error;
  }

  if (knownUserId && path !== '/auth/me') {
    const mine = epoch;
    let me: ApiData<UserSelf>;

    try {
      me = await send<ApiData<UserSelf>>('/auth/me', {
        accessToken: token,
      });
    } catch (error) {
      if (isSessionEndedError(error)) endSession();
      throw error;
    }

    if (epoch !== mine) throw new SessionChangedError();

    if (me.data.id !== knownUserId) {
      markChanged();
      throw new SessionChangedError();
    }
  }

  return token;
}

// Llamada que necesita sesión. Ante un 401 renueva una vez y reintenta una
// vez. Si la sesión terminó, avisa con "ended". Un error de red o un 503 no
// cierra la sesión: sube a la pantalla.
export async function authorizedRequest<T>(
  path: `/${string}`,
  options: Omit<ApiRequestOptions, 'accessToken'> = {},
): Promise<T> {
  const token = accessToken ?? (await renewForRequest(path));

  try {
    return await send<T>(path, { ...options, accessToken: token });
  } catch (error) {
    if (!isUnauthorized(error)) {
      if (isSessionEndedError(error)) endSession();
      throw error;
    }
  }

  const renewed = await renewForRequest(path);

  try {
    return await send<T>(path, { ...options, accessToken: renewed });
  } catch (error) {
    if (isSessionEndedError(error)) endSession();
    throw error;
  }
}

export async function fetchCurrentUser(): Promise<UserSelf> {
  const mine = epoch;
  const response = await authorizedRequest<ApiData<UserSelf>>('/auth/me');

  if (epoch !== mine) throw new SessionChangedError();

  knownUserId = response.data.id;
  return response.data;
}

// Al cargar la página: renovar y después preguntar quién es. Devuelve null si
// no hay sesión. Un error incierto sube para mostrar "no pudimos comprobar".
export function restoreSession(): Promise<UserSelf | null> {
  if (!isApiConfigured()) return Promise.resolve(null);
  if (restoreInFlight) return restoreInFlight;

  const request = (async () => {
    try {
      await refreshSession();
    } catch (error) {
      if (isSessionEndedError(error)) {
        clearLocalSession();
        return null;
      }
      throw error;
    }

    return fetchCurrentUser();
  })();

  restoreInFlight = request;
  const release = () => {
    if (restoreInFlight === request) restoreInFlight = null;
  };
  request.then(release, release);

  return request;
}

// Cierra la sesión con la cookie y, si hay llave en memoria, también con el
// Bearer, que el backend usa cuando falta la cookie. Solo un 204 confirma el
// cierre. Con 401 el servidor no lo confirma, pero la sesión de este navegador
// ya no sirve: se borra y se informa sin decir que se cerró.
export function logout(): Promise<{ confirmed: boolean }> {
  const token = accessToken;
  startNewEpoch();

  return withSessionTurn(async () => {
    try {
      await send<void>('/auth/logout', {
        method: 'POST',
        includeCredentials: true,
        accessToken: token ?? undefined,
      });
    } catch (error) {
      if (isUnauthorized(error)) {
        clearLocalSession();
        broadcast('signed-out');
        return { confirmed: false };
      }

      // Red, 5xx o demasiados intentos: la sesión sigue abierta.
      throw error;
    }

    clearLocalSession();
    broadcast('signed-out');
    return { confirmed: true };
  });
}

// Después de cambiar la contraseña el backend revocó todas las sesiones: se
// borra la de este navegador sin llamar al servidor, se descartan las
// respuestas en curso y se avisa a las otras pestañas para que comprueben.
export function discardSession() {
  startNewEpoch();
  clearLocalSession();
  broadcast('signed-out');
}
