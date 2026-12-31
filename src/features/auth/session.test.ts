import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type SessionModule = typeof import('./session');

const API = 'http://localhost:3000/api';
const PASSWORD = 'una frase larga y segura';
const fetchMock = vi.fn<typeof fetch>();

// --- Respuestas del backend -------------------------------------------------

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status });
}

function user(id: string) {
  return {
    id,
    publicId: `p-${id}`,
    email: `${id}@example.com`,
    firstName: null,
    lastName: null,
    nickname: null,
    phoneNumber: '+51999888777',
    countryCode: 'PE',
    emailVerifiedAt: '2026-12-28T00:00:00.000Z',
    createdAt: '2026-12-28T00:00:00.000Z',
  };
}

const session = (token: string) =>
  json({ data: { accessToken: token, expiresIn: 900, tokenType: 'Bearer' } }, 200);
const loggedIn = (token: string, id = 'ana') =>
  json(
    {
      data: { user: user(id), accessToken: token, expiresIn: 900, tokenType: 'Bearer' },
    },
    200,
  );
const me = (id: string) => json({ data: user(id) }, 200);
const ok = () => json({ data: { items: [] } }, 200);
const failure = (code: string, status: number) =>
  json({ error: { code, message: 'x' } }, status);
const noContent = () => new Response(null, { status: 204 });
const networkError = () => new TypeError('Failed to fetch');

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const flush = () => new Promise((done) => setTimeout(done, 0));

function calls() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    path: String(url).replace(API, ''),
    credentials: init?.credentials,
    bearer: new Headers(init?.headers).get('Authorization'),
  }));
}

// --- Pestañas, turno entre pestañas y canal --------------------------------

// Cada import nuevo del módulo es como otra pestaña: su propia memoria.
async function openTab(): Promise<SessionModule> {
  vi.resetModules();
  return import('./session');
}

async function signIn(tab: SessionModule, token = 'L1', id = 'ana') {
  fetchMock.mockResolvedValueOnce(loggedIn(token, id));
  await tab.login(`${id}@example.com`, PASSWORD);
}

// navigator.locks simulado: un turno compartido por todas las "pestañas".
function installLocks() {
  let tail: Promise<unknown> = Promise.resolve();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request(_name: string, callback: () => Promise<unknown>) {
        const result = tail.then(() => callback());
        tail = result.catch(() => undefined);
        return result;
      },
    },
  });
}

class FakeChannel {
  static open = new Set<FakeChannel>();
  static posted: unknown[] = [];
  onmessage: ((message: { data: unknown }) => void) | null = null;

  constructor(readonly name: string) {
    FakeChannel.open.add(this);
  }

  // Como el real: llega a los demás canales con el mismo nombre, no al propio.
  postMessage(data: unknown) {
    FakeChannel.posted.push(data);
    for (const other of FakeChannel.open) {
      if (other !== this && other.name === this.name) {
        queueMicrotask(() => other.onmessage?.({ data }));
      }
    }
  }

  close() {
    FakeChannel.open.delete(this);
  }
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('BroadcastChannel', FakeChannel);
});

afterEach(() => {
  vi.useRealTimers();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'locks');
  FakeChannel.open.clear();
  FakeChannel.posted = [];
  localStorage.clear();
  sessionStorage.clear();
});

describe('Llave de acceso', () => {
  it('se guarda solo en memoria y el login usa la cookie', async () => {
    const tab = await openTab();
    await signIn(tab, 'L1');

    expect(tab.hasAccessToken()).toBe(true);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(calls()[0]).toMatchObject({
      path: '/auth/login',
      credentials: 'include',
    });

    fetchMock.mockResolvedValueOnce(ok());
    await tab.authorizedRequest('/wallets');
    expect(calls()[1].bearer).toBe('Bearer L1');
  });
});

describe('Un solo turno', () => {
  it('dos renovaciones a la vez en la misma pestaña hacen un solo pedido', async () => {
    const tab = await openTab();
    fetchMock.mockResolvedValue(session('R1'));

    const tokens = await Promise.all([
      tab.refreshSession(),
      tab.refreshSession(),
    ]);

    expect(tokens).toEqual(['R1', 'R1']);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(calls()[0]).toMatchObject({
      path: '/auth/refresh',
      credentials: 'include',
    });
  });

  it('entre pestañas las renovaciones nunca se superponen', async () => {
    installLocks();
    const tabA = await openTab();
    const tabB = await openTab();
    let active = 0;
    let maxActive = 0;
    let count = 0;

    fetchMock.mockImplementation(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((done) => setTimeout(done, 10));
      active -= 1;
      count += 1;
      return session(`R${count}`);
    });

    await Promise.all([tabA.refreshSession(), tabB.refreshSession()]);

    // La segunda pestaña salió recién cuando la primera terminó.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(maxActive).toBe(1);
  });

  it('sin navigator.locks no se rompe y protege la misma pestaña', async () => {
    expect('locks' in navigator).toBe(false);
    const tab = await openTab();
    fetchMock.mockResolvedValue(session('R1'));

    await Promise.all([tab.refreshSession(), tab.refreshSession()]);
    expect(fetchMock).toHaveBeenCalledOnce();

    fetchMock.mockResolvedValueOnce(loggedIn('L1'));
    await expect(tab.login('ana@example.com', PASSWORD)).resolves.toMatchObject(
      { id: 'ana' },
    );
  });

  it('el login espera a la renovación en curso y descarta su llave vieja', async () => {
    const tab = await openTab();
    const pendingRefresh = deferred<Response>();
    fetchMock
      .mockImplementationOnce(() => pendingRefresh.promise)
      .mockResolvedValueOnce(loggedIn('L1'))
      .mockResolvedValueOnce(ok());

    const refreshing = tab.refreshSession();
    const loggingIn = tab.login('ana@example.com', PASSWORD);
    await flush();

    // El login todavía no salió: espera su turno.
    expect(fetchMock).toHaveBeenCalledOnce();

    pendingRefresh.resolve(session('VIEJA'));
    await expect(refreshing).rejects.toBeInstanceOf(tab.SessionChangedError);
    await loggingIn;

    await tab.authorizedRequest('/wallets');
    expect(calls().map((call) => call.path)).toEqual([
      '/auth/refresh',
      '/auth/login',
      '/wallets',
    ]);
    expect(calls()[2].bearer).toBe('Bearer L1');
  });

  it('una renovación que llega después del logout no vuelve a guardar la llave', async () => {
    const tab = await openTab();
    await signIn(tab, 'L1');
    const pendingRefresh = deferred<Response>();
    fetchMock
      .mockImplementationOnce(() => pendingRefresh.promise)
      .mockResolvedValueOnce(noContent());

    const refreshing = tab.refreshSession();
    const loggingOut = tab.logout();
    pendingRefresh.resolve(session('VIEJA'));

    await expect(refreshing).rejects.toBeInstanceOf(tab.SessionChangedError);
    await expect(loggingOut).resolves.toEqual({ confirmed: true });
    expect(tab.hasAccessToken()).toBe(false);
  });

  it('un resultado incierto no se reintenta solo', async () => {
    const tab = await openTab();
    fetchMock.mockRejectedValueOnce(networkError());

    await expect(tab.refreshSession()).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
    expect(fetchMock).toHaveBeenCalledOnce();

    // Un pedido posterior, explícito, sí sale de nuevo.
    fetchMock.mockResolvedValueOnce(session('R1'));
    await expect(tab.refreshSession()).resolves.toBe('R1');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('Llamadas privadas', () => {
  it('ante un 401 renueva una vez y reintenta con la llave nueva', async () => {
    const tab = await openTab();
    await signIn(tab, 'L1', 'ana');
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'))
      .mockResolvedValueOnce(ok());

    await expect(tab.authorizedRequest('/wallets')).resolves.toEqual({
      data: { items: [] },
    });
    expect(calls().map((call) => call.path)).toEqual([
      '/auth/login',
      '/wallets',
      '/auth/refresh',
      '/auth/me',
      '/wallets',
    ]);
    expect(calls()[4].bearer).toBe('Bearer R1');
  });

  it('si vuelve a dar 401 termina la sesión y avisa, sin reintentar más', async () => {
    const tab = await openTab();
    const events: unknown[] = [];
    tab.subscribeToSession((event) => events.push(event));
    await signIn(tab);
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await expect(tab.authorizedRequest('/wallets')).rejects.toMatchObject({
      status: 401,
    });
    expect(events).toEqual([{ type: 'ended' }]);
    expect(tab.hasAccessToken()).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('si la renovación dice que la sesión terminó, avisa', async () => {
    const tab = await openTab();
    const events: unknown[] = [];
    tab.subscribeToSession((event) => events.push(event));
    await signIn(tab);
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await expect(tab.authorizedRequest('/wallets')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    expect(events).toEqual([{ type: 'ended' }]);
    expect(tab.hasAccessToken()).toBe(false);
  });

  it('un error de red o un 503 no cierran la sesión', async () => {
    const tab = await openTab();
    const events: unknown[] = [];
    tab.subscribeToSession((event) => events.push(event));
    await signIn(tab);

    fetchMock.mockResolvedValueOnce(failure('SERVICE_UNAVAILABLE', 503));
    await expect(tab.authorizedRequest('/wallets')).rejects.toMatchObject({
      status: 503,
    });

    fetchMock.mockRejectedValueOnce(networkError());
    await expect(tab.authorizedRequest('/wallets')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });

    expect(events).toEqual([]);
    expect(tab.hasAccessToken()).toBe(true);
  });

  it('si al renovar la cookie es de otra cuenta, no mezcla los datos', async () => {
    const tab = await openTab();
    const events: unknown[] = [];
    tab.subscribeToSession((event) => events.push(event));
    await signIn(tab, 'L1', 'ana');
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(session('R-beto'))
      .mockResolvedValueOnce(me('beto'));

    await expect(tab.authorizedRequest('/wallets')).rejects.toBeInstanceOf(
      tab.SessionChangedError,
    );
    // No se pidió /wallets con la llave de la otra cuenta.
    expect(calls().filter((call) => call.path === '/wallets')).toHaveLength(1);
    expect(events).toEqual([{ type: 'changed' }]);
    expect(tab.hasAccessToken()).toBe(false);
  });
});

describe('Cierre de sesión', () => {
  it('envía la cookie y el Bearer, y solo un 204 lo confirma', async () => {
    const tab = await openTab();
    await signIn(tab, 'L1');
    fetchMock.mockResolvedValueOnce(noContent());

    await expect(tab.logout()).resolves.toEqual({ confirmed: true });
    expect(calls()[1]).toEqual({
      path: '/auth/logout',
      credentials: 'include',
      bearer: 'Bearer L1',
    });
    expect(tab.hasAccessToken()).toBe(false);
  });

  it('si el servidor falla no se da por cerrada y la sesión sigue', async () => {
    for (const answer of [
      () => Promise.resolve(failure('INTERNAL_SERVER_ERROR', 500)),
      () => Promise.resolve(failure('SERVICE_UNAVAILABLE', 503)),
      () => Promise.reject(networkError()),
    ]) {
      const tab = await openTab();
      await signIn(tab, 'L1');
      FakeChannel.posted = [];
      fetchMock.mockImplementationOnce(answer);

      await expect(tab.logout()).rejects.toBeDefined();
      expect(tab.hasAccessToken()).toBe(true);
      expect(FakeChannel.posted).toEqual([]);
    }
  });

  it('con 401 no lo confirma, pero borra la sesión de este navegador', async () => {
    const tab = await openTab();
    await signIn(tab, 'L1');
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await expect(tab.logout()).resolves.toEqual({ confirmed: false });
    expect(tab.hasAccessToken()).toBe(false);
  });
});

describe('Después de cambiar la contraseña', () => {
  it('descarta la sesión local, avisa y no guarda una llave que llega tarde', async () => {
    const tab = await openTab();
    await signIn(tab, 'L1');
    FakeChannel.posted = [];
    const pendingRefresh = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pendingRefresh.promise);

    const refreshing = tab.refreshSession().catch((error: unknown) => error);
    tab.discardSession();
    pendingRefresh.resolve(session('VIEJA'));

    await expect(refreshing).resolves.toBeInstanceOf(tab.SessionChangedError);
    expect(tab.hasAccessToken()).toBe(false);
    expect(FakeChannel.posted).toEqual([{ type: 'signed-out' }]);
  });
});

describe('Varias pestañas', () => {
  it('si otra pestaña inicia sesión, esta borra su llave y vuelve a comprobar', async () => {
    const tabA = await openTab();
    const tabB = await openTab();
    const eventsB: unknown[] = [];
    tabA.subscribeToSession(() => undefined);
    tabB.subscribeToSession((event) => eventsB.push(event));

    await signIn(tabB, 'L-beto', 'beto');
    await flush();
    eventsB.length = 0;

    await signIn(tabA, 'L-ana', 'ana');
    await flush();

    expect(eventsB).toEqual([{ type: 'changed' }]);
    expect(tabB.hasAccessToken()).toBe(false);
  });

  it('si otra pestaña cierra sesión, esta se entera', async () => {
    const tabA = await openTab();
    const tabB = await openTab();
    const eventsB: unknown[] = [];
    tabA.subscribeToSession(() => undefined);
    tabB.subscribeToSession((event) => eventsB.push(event));
    await signIn(tabA, 'L-ana', 'ana');
    await signIn(tabB, 'L-ana-2', 'ana');
    await flush();
    eventsB.length = 0;

    fetchMock.mockResolvedValueOnce(noContent());
    await tabA.logout();
    await flush();

    expect(eventsB).toEqual([{ type: 'changed' }]);
    expect(tabB.hasAccessToken()).toBe(false);
  });

  it('por el canal solo viaja el tipo de aviso, nunca una llave', async () => {
    const tabA = await openTab();
    await signIn(tabA, 'L-secreta', 'ana');
    fetchMock.mockResolvedValueOnce(noContent());
    await tabA.logout();

    expect(FakeChannel.posted).toEqual([
      { type: 'signed-in' },
      { type: 'signed-out' },
    ]);
    expect(JSON.stringify(FakeChannel.posted)).not.toContain('L-secreta');
  });
});

describe('Al recargar la página', () => {
  it('renueva y después pregunta quién es, una sola vez aunque se pida dos veces', async () => {
    const tab = await openTab();
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'));

    const [first, second] = await Promise.all([
      tab.restoreSession(),
      tab.restoreSession(),
    ]);

    expect(first).toMatchObject({ id: 'ana' });
    expect(second).toBe(first);
    expect(calls()).toEqual([
      { path: '/auth/refresh', credentials: 'include', bearer: null },
      { path: '/auth/me', credentials: 'omit', bearer: 'Bearer R1' },
    ]);
  });

  it('sin cookie de sesión no hay usuario y no pregunta quién es', async () => {
    const tab = await openTab();
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await expect(tab.restoreSession()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('un error incierto sube para poder mostrar "no pudimos comprobar"', async () => {
    const tab = await openTab();
    fetchMock.mockRejectedValueOnce(networkError());

    await expect(tab.restoreSession()).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('sin VITE_API_URL no llama al servidor', async () => {
    vi.stubEnv('VITE_API_URL', '');
    const tab = await openTab();

    await expect(tab.restoreSession()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Límite de tiempo', () => {
  // Un servidor que nunca responde, pero sí atiende la cancelación.
  function hangUntilAborted(signals: AbortSignal[]) {
    return (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) signals.push(signal);
        signal?.addEventListener('abort', () =>
          reject(new DOMException('Cancelado', 'AbortError')),
        );
      });
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('un refresh colgado libera el turno al vencer y el login funciona', async () => {
    const tab = await openTab();
    const signals: AbortSignal[] = [];
    fetchMock
      .mockImplementationOnce(hangUntilAborted(signals))
      .mockResolvedValueOnce(loggedIn('L1'));

    const refreshing = tab.refreshSession();
    const refreshResult = refreshing.catch((error: unknown) => error);
    const loggingIn = tab.login('ana@example.com', PASSWORD);
    await vi.advanceTimersByTimeAsync(tab.SESSION_TIMEOUT_MS - 1);

    // Antes de vencer, el login sigue esperando su turno.
    expect(fetchMock).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(1);

    await expect(refreshResult).resolves.toMatchObject({
      code: 'NETWORK_ERROR',
    });
    expect(signals[0].aborted).toBe(true);
    await expect(loggingIn).resolves.toMatchObject({ id: 'ana' });
    expect(calls().map((call) => call.path)).toEqual([
      '/auth/refresh',
      '/auth/login',
    ]);
  });

  it('libera el turno para las otras pestañas', async () => {
    installLocks();
    const tabA = await openTab();
    const tabB = await openTab();
    fetchMock
      .mockImplementationOnce(hangUntilAborted([]))
      .mockResolvedValueOnce(loggedIn('L1'));

    const stuck = tabA.refreshSession().catch((error: unknown) => error);
    const loggingIn = tabB.login('ana@example.com', PASSWORD);
    await vi.advanceTimersByTimeAsync(tabA.SESSION_TIMEOUT_MS);

    await expect(stuck).resolves.toMatchObject({ code: 'NETWORK_ERROR' });
    await expect(loggingIn).resolves.toMatchObject({ id: 'ana' });
  });

  it('libera el turno aunque el pedido no atienda la cancelación', async () => {
    const tab = await openTab();
    fetchMock
      .mockImplementationOnce(() => new Promise<Response>(() => undefined))
      .mockResolvedValueOnce(loggedIn('L1'));

    const stuck = tab.refreshSession().catch((error: unknown) => error);
    const loggingIn = tab.login('ana@example.com', PASSWORD);
    await vi.advanceTimersByTimeAsync(tab.SESSION_TIMEOUT_MS);

    await expect(stuck).resolves.toMatchObject({ code: 'NETWORK_ERROR' });
    await expect(loggingIn).resolves.toMatchObject({ id: 'ana' });
  });

  it('un refresh vencido no se reintenta y no cierra la sesión', async () => {
    const tab = await openTab();
    const events: unknown[] = [];
    tab.subscribeToSession((event) => events.push(event));
    await signIn(tab, 'L1');
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockImplementationOnce(hangUntilAborted([]));

    const request = tab.authorizedRequest('/wallets').catch((error) => error);
    await vi.advanceTimersByTimeAsync(tab.SESSION_TIMEOUT_MS);

    await expect(request).resolves.toMatchObject({ code: 'NETWORK_ERROR' });
    await vi.advanceTimersByTimeAsync(tab.SESSION_TIMEOUT_MS);
    expect(calls().map((call) => call.path)).toEqual([
      '/auth/login',
      '/wallets',
      '/auth/refresh',
    ]);
    expect(events).toEqual([]);
  });

  it('las llamadas privadas también vencen, como error de red y sin cerrar la sesión', async () => {
    const tab = await openTab();
    const events: unknown[] = [];
    tab.subscribeToSession((event) => events.push(event));
    await signIn(tab, 'L1');
    const signals: AbortSignal[] = [];
    fetchMock.mockImplementationOnce(hangUntilAborted(signals));

    const request = tab.authorizedRequest('/wallets').catch((error) => error);
    await vi.advanceTimersByTimeAsync(tab.SESSION_TIMEOUT_MS - 1);
    expect(signals[0].aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    await expect(request).resolves.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(signals[0].aborted).toBe(true);
    // No se intenta renovar ni se cierra la sesión.
    expect(calls().map((call) => call.path)).toEqual(['/auth/login', '/wallets']);
    expect(events).toEqual([]);
    expect(tab.hasAccessToken()).toBe(true);
  });
});
