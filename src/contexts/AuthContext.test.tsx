import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

type AuthModule = typeof import('./AuthContext');
type SessionModule = typeof import('../features/auth/session');

const API = 'http://localhost:3000/api';
const fetchMock = vi.fn<typeof fetch>();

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
const me = (id: string) => json({ data: user(id) }, 200);
const failure = (code: string, status: number) =>
  json({ error: { code, message: 'x' } }, status);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function paths() {
  return fetchMock.mock.calls.map(([url]) => String(url).replace(API, ''));
}

// Canal simulado: el mensaje llega a los otros canales con el mismo nombre.
class FakeChannel {
  static open = new Set<FakeChannel>();
  onmessage: ((message: { data: unknown }) => void) | null = null;

  constructor(readonly name: string) {
    FakeChannel.open.add(this);
  }

  postMessage(data: unknown) {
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

let auth: AuthModule;
let sessionModule: SessionModule;
let latest: ReturnType<AuthModule['useAuth']>;

function Probe() {
  latest = auth.useAuth();
  return (
    <p data-testid="probe">
      {latest.status}|{latest.user?.email ?? 'sin usuario'}|
      {latest.notice ?? 'sin aviso'}
    </p>
  );
}

function probe() {
  return screen.getByTestId('probe').textContent;
}

async function renderProvider() {
  render(
    <StrictMode>
      <auth.AuthProvider>
        <Probe />
      </auth.AuthProvider>
    </StrictMode>,
  );
  await act(async () => {
    await new Promise((done) => setTimeout(done, 0));
  });
}

beforeEach(async () => {
  vi.stubEnv('VITE_API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('BroadcastChannel', FakeChannel);
  // Memoria de sesión nueva en cada test, como una pestaña recién abierta.
  vi.resetModules();
  auth = await import('./AuthContext');
  sessionModule = await import('../features/auth/session');
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  FakeChannel.open.clear();
});

describe('AuthProvider al cargar la página', () => {
  it('en StrictMode hace un solo refresh y un solo me', async () => {
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'));

    await renderProvider();

    expect(probe()).toBe('authenticated|ana@example.com|sin aviso');
    expect(paths()).toEqual(['/auth/refresh', '/auth/me']);
  });

  it('mientras comprueba muestra "cargando" sin usuario', async () => {
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    await renderProvider();
    expect(probe()).toBe('loading|sin usuario|sin aviso');

    fetchMock.mockResolvedValueOnce(me('ana'));
    await act(async () => {
      pending.resolve(session('R1'));
      await new Promise((done) => setTimeout(done, 0));
    });
    expect(probe()).toBe('authenticated|ana@example.com|sin aviso');
  });

  it('sin cookie de sesión queda sin sesión', async () => {
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await renderProvider();

    expect(probe()).toBe('anonymous|sin usuario|sin aviso');
    expect(paths()).toEqual(['/auth/refresh']);
  });

  it('con un error de red no echa a nadie y permite reintentar', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await renderProvider();
    expect(probe()).toBe('unavailable|sin usuario|sin aviso');

    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'));
    await act(async () => {
      latest.retry();
      await new Promise((done) => setTimeout(done, 0));
    });
    expect(probe()).toBe('authenticated|ana@example.com|sin aviso');
  });

  it('si la sesión termina mientras carga, no avisa "Tu sesión terminó"', async () => {
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await renderProvider();

    expect(probe()).toBe('anonymous|sin usuario|sin aviso');
  });

  it('sin VITE_API_URL no llama al servidor', async () => {
    vi.stubEnv('VITE_API_URL', '');

    await renderProvider();

    expect(probe()).toBe('anonymous|sin usuario|sin aviso');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('AuthProvider con la sesión iniciada', () => {
  async function startAs(id: string) {
    fetchMock
      .mockResolvedValueOnce(session(`R-${id}`))
      .mockResolvedValueOnce(me(id));
    await renderProvider();
    fetchMock.mockClear();
  }

  it('si otra pestaña entra con otra cuenta, nunca muestra la anterior', async () => {
    await startAs('ana');
    const pendingRefresh = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pendingRefresh.promise);

    // Otra pestaña avisa que inició sesión.
    await act(async () => {
      new FakeChannel('studelyx-auth').postMessage({ type: 'signed-in' });
      await new Promise((done) => setTimeout(done, 0));
    });
    expect(probe()).toBe('loading|sin usuario|sin aviso');

    fetchMock.mockResolvedValueOnce(me('beto'));
    await act(async () => {
      pendingRefresh.resolve(session('R-beto'));
      await new Promise((done) => setTimeout(done, 0));
    });
    expect(probe()).toBe('authenticated|beto@example.com|sin aviso');
    expect(paths()).toEqual(['/auth/refresh', '/auth/me']);
  });

  it('si la sesión vence, queda sin sesión con el aviso', async () => {
    await startAs('ana');
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await act(async () => {
      await sessionModule.authorizedRequest('/wallets').catch(() => undefined);
    });

    expect(probe()).toBe('anonymous|sin usuario|expired');
  });

  it('cerrar sesión: 204 lo confirma y 401 no', async () => {
    await startAs('ana');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await act(() => latest.signOut());
    expect(probe()).toBe('anonymous|sin usuario|signed-out');

    vi.resetModules();
    auth = await import('./AuthContext');
    cleanup();
    await startAs('ana');
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));
    await act(() => latest.signOut());
    expect(probe()).toBe('anonymous|sin usuario|logout-unconfirmed');
  });

  it('si el servidor no confirma el cierre, la sesión sigue abierta', async () => {
    await startAs('ana');
    fetchMock.mockResolvedValueOnce(failure('SERVICE_UNAVAILABLE', 503));

    await act(async () => {
      await expect(latest.signOut()).rejects.toMatchObject({ status: 503 });
    });

    expect(probe()).toBe('authenticated|ana@example.com|sin aviso');
  });
});

describe('AuthProvider al iniciar sesión', () => {
  it('si el login falla mientras comprobaba, no queda cargando', async () => {
    const pendingRefresh = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pendingRefresh.promise);
    await renderProvider();

    fetchMock
      .mockResolvedValueOnce(failure('INVALID_CREDENTIALS', 401))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await act(async () => {
      const signing = latest
        .signIn('ana@example.com', 'una frase larga y segura')
        .catch(() => undefined);
      pendingRefresh.resolve(session('VIEJA'));
      await signing;
      await new Promise((done) => setTimeout(done, 0));
    });

    expect(probe()).toBe('anonymous|sin usuario|sin aviso');
    expect(paths()).toEqual(['/auth/refresh', '/auth/login', '/auth/refresh']);
  });

  it('con login correcto muestra al usuario', async () => {
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));
    await renderProvider();

    fetchMock.mockResolvedValueOnce(
      json(
        {
          data: {
            user: user('ana'),
            accessToken: 'L1',
            expiresIn: 900,
            tokenType: 'Bearer',
          },
        },
        200,
      ),
    );
    await act(async () => {
      await latest.signIn('ana@example.com', 'una frase larga y segura');
    });

    expect(probe()).toBe('authenticated|ana@example.com|sin aviso');
  });
});

describe('AuthProvider con el servidor colgado', () => {
  it('al vencer el límite queda "no pudimos comprobar", con Reintentar', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fetchMock.mockImplementationOnce(() => new Promise<Response>(() => undefined));

    render(
      <StrictMode>
        <auth.AuthProvider>
          <Probe />
        </auth.AuthProvider>
      </StrictMode>,
    );
    await act(() => vi.advanceTimersByTimeAsync(19_000));
    expect(probe()).toBe('loading|sin usuario|sin aviso');

    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(probe()).toBe('unavailable|sin usuario|sin aviso');

    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'));
    await act(async () => {
      latest.retry();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(probe()).toBe('authenticated|ana@example.com|sin aviso');
    expect(paths()).toEqual(['/auth/refresh', '/auth/refresh', '/auth/me']);
  });
});
