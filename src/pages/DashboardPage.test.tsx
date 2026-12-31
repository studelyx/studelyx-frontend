import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

const API = 'http://localhost:3000/api';
const PASSWORD = 'una frase larga y segura';
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status });
}

function user(id: string, firstName: string | null = null) {
  return {
    id,
    publicId: `p-${id}`,
    email: `${id}@example.com`,
    firstName,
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
const me = (id: string, firstName: string | null = null) =>
  json({ data: user(id, firstName) }, 200);
const loggedIn = (id: string) =>
  json(
    {
      data: {
        user: user(id, 'Ana'),
        accessToken: 'L1',
        expiresIn: 900,
        tokenType: 'Bearer',
      },
    },
    200,
  );
const failure = (code: string, status: number) =>
  json({ error: { code, message: 'x' } }, status);

function balance(currencyCode: string, amount: string, decimalPlaces = 2) {
  return { currencyCode, amount, decimalPlaces, active: true };
}

const ANA_BALANCES = [
  balance('ARS', '0.00000000'),
  balance('COP', '2500000.00000000', 0),
  balance('PEN', '35.50000000'),
  balance('USD', '100.00000000'),
];

function wallet(
  balances = ANA_BALANCES,
  totalUsd: string | null = null,
) {
  return json(
    {
      data: {
        id: 'w1',
        balances,
        totalUsd,
        totalUsdReason: totalUsd === null ? 'RATES_UNAVAILABLE' : null,
      },
    },
    200,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 0));
  });

function paths() {
  return fetchMock.mock.calls.map(([url]) => String(url).replace(API, ''));
}

// Canal simulado entre pestañas: llega a los otros canales del mismo nombre.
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

async function renderAt(path: string) {
  vi.resetModules();
  const { appRoutes } = await import('../app/router');
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });

  render(<RouterProvider router={router} />);
  await settle();
  return router;
}

// Sesión recuperada al cargar: refresh y me, y después la billetera.
async function renderSignedIn(walletResponse = wallet()) {
  fetchMock
    .mockResolvedValueOnce(session('R1'))
    .mockResolvedValueOnce(me('ana', 'Ana'))
    .mockResolvedValueOnce(walletResponse);
  const router = await renderAt('/dashboard');
  await settle();
  return router;
}

function cards() {
  return within(screen.getByRole('list')).getAllByRole('listitem');
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('BroadcastChannel', FakeChannel);
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  FakeChannel.open.clear();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('Ruta protegida', () => {
  it('sin sesión lleva a /login y después de entrar vuelve a /dashboard', async () => {
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));
    const router = await renderAt('/dashboard');

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ from: '/dashboard' });
    expect(screen.queryByText('Tu billetera')).toBeNull();

    fetchMock.mockResolvedValueOnce(loggedIn('ana')).mockResolvedValueOnce(wallet());
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: PASSWORD },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await settle();
    await settle();

    expect(router.state.location.pathname).toBe('/dashboard');
    expect(screen.getByRole('heading', { name: 'Hola, Ana' })).toBeTruthy();
  });

  it('mientras comprueba la sesión no muestra contenido privado', async () => {
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);
    const router = await renderAt('/dashboard');

    // Espera en la misma ruta: todavía no sabe si hay que ir a /login.
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(screen.getByRole('status').textContent).toBe(
      'Comprobando tu sesión…',
    );
    expect(screen.queryByText('Tu billetera')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    expect(paths()).toEqual(['/auth/refresh']);

    pending.resolve(failure('UNAUTHORIZED', 401));
    await settle();
  });

  it('si no pudo comprobar la sesión avisa y deja reintentar, sin ir a /login', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const router = await renderAt('/dashboard');

    expect(router.state.location.pathname).toBe('/dashboard');
    expect(
      screen.getByRole('heading', { name: 'No pudimos comprobar tu sesión' }),
    ).toBeTruthy();
    expect(screen.queryByText('Tu billetera')).toBeNull();

    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana', 'Ana'))
      .mockResolvedValueOnce(wallet());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await settle();
    await settle();

    expect(screen.getByRole('heading', { name: 'Hola, Ana' })).toBeTruthy();
  });

  it('al cerrar sesión a mano va a /login sin guardar el regreso', async () => {
    const router = await renderSignedIn();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await settle();

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state ?? null).toBeNull();
    expect(screen.getByText('Cerraste sesión.')).toBeTruthy();
    expect(screen.queryByText('Tu billetera')).toBeNull();
  });

  it('si el cierre de sesión falla, avisa y sigue en el dashboard', async () => {
    const router = await renderSignedIn();
    fetchMock.mockResolvedValueOnce(failure('SERVICE_UNAVAILABLE', 503));

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await settle();

    expect(router.state.location.pathname).toBe('/dashboard');
    expect(
      screen.getByText('No pudimos cerrar la sesión. Inténtalo de nuevo.'),
    ).toBeTruthy();
    expect(screen.getByText('Tu billetera')).toBeTruthy();
  });

  it('si la sesión vence en el dashboard, avisa en /login y después vuelve', async () => {
    // La billetera queda pendiente para hacer vencer la sesión ya adentro.
    const pendingWallet = deferred<Response>();
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana', 'Ana'))
      .mockImplementationOnce(() => pendingWallet.promise);
    const router = await renderAt('/dashboard');
    await settle();

    expect(router.state.location.pathname).toBe('/dashboard');
    expect(screen.getByText('Cargando tus saldos…')).toBeTruthy();

    // /wallet responde 401 y la renovación también: la sesión terminó.
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));
    await act(async () => {
      pendingWallet.resolve(failure('UNAUTHORIZED', 401));
      await new Promise((done) => setTimeout(done, 0));
    });
    await settle();

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ from: '/dashboard' });
    expect(
      screen.getByText('Tu sesión terminó. Vuelve a iniciar sesión.'),
    ).toBeTruthy();
    expect(screen.queryByText('Tu billetera')).toBeNull();

    fetchMock.mockResolvedValueOnce(loggedIn('ana')).mockResolvedValueOnce(wallet());
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: PASSWORD },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await settle();
    await settle();

    expect(router.state.location.pathname).toBe('/dashboard');
    expect(screen.getByText('100.00')).toBeTruthy();
    expect(paths()).toEqual([
      '/auth/refresh',
      '/auth/me',
      '/wallet',
      '/auth/refresh',
      '/auth/login',
      '/wallet',
    ]);
  });
});

describe('Dashboard', () => {
  it('saluda y muestra las cuatro monedas con sus decimales', async () => {
    await renderSignedIn();

    expect(screen.getByRole('heading', { name: 'Hola, Ana' })).toBeTruthy();
    expect(screen.getByText(/no es dinero real/)).toBeTruthy();
    expect(cards().map((card) => card.textContent)).toEqual([
      'USDDólar estadounidense100.00 USD',
      'ARSPeso argentino0.00 ARS',
      'COPPeso colombiano2,500,000 COP',
      'PENSol peruano35.50 PEN',
    ]);

    const [url, init] = fetchMock.mock.calls[2];
    expect(String(url)).toBe(`${API}/wallet`);
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer R1');
    expect(init?.credentials).toBe('omit');
  });

  it('sin cotizaciones dice que el total no está disponible, sin inventarlo', async () => {
    await renderSignedIn();

    expect(
      screen.getByText(/El total todavía no está disponible/),
    ).toBeTruthy();
    expect(screen.queryByText(/\d USD$/)).toBeNull();
  });

  it('con total disponible lo muestra tal como llega', async () => {
    await renderSignedIn(wallet(ANA_BALANCES, '1234.56'));

    expect(screen.getByText('1,234.56 USD')).toBeTruthy();
    expect(screen.queryByText(/El total todavía no está disponible/)).toBeNull();
  });

  it('si falta una moneda no inventa el saldo y no muestra monedas extra', async () => {
    await renderSignedIn(
      wallet([balance('EUR', '50.00000000'), balance('USD', '100.00000000')]),
    );

    expect(cards()).toHaveLength(4);
    expect(screen.getAllByText('Sin saldo registrado')).toHaveLength(3);
    expect(screen.queryByText(/EUR/)).toBeNull();
  });

  it('sin billetera avisa y permite reintentar', async () => {
    await renderSignedIn(failure('WALLET_NOT_FOUND', 404));

    expect(
      screen.getByText(/Todavía no encontramos una billetera/),
    ).toBeTruthy();

    fetchMock.mockResolvedValueOnce(wallet());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await settle();

    expect(cards()).toHaveLength(4);
  });

  it('con un error del servicio muestra el motivo y Reintentar', async () => {
    await renderSignedIn(failure('SERVICE_UNAVAILABLE', 503));

    expect(screen.getByRole('alert').textContent).toBe(
      'El servicio no está disponible. Inténtalo más tarde.',
    );
    expect(screen.queryByRole('list')).toBeNull();

    fetchMock.mockResolvedValueOnce(wallet());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await settle();

    expect(cards()).toHaveLength(4);
  });

  it('si /wallet no responde, a los 20 s muestra el error con Reintentar sin cerrar la sesión', async () => {
    // Relojes simulados solo para setTimeout: así no se esperan 20 s reales.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const tick = (ms: number) =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });

    try {
      const signals: AbortSignal[] = [];
      fetchMock
        .mockResolvedValueOnce(session('R1'))
        .mockResolvedValueOnce(me('ana', 'Ana'))
        .mockImplementationOnce(
          (_url, init) =>
            new Promise<Response>((_resolve, reject) => {
              const signal = init?.signal as AbortSignal;
              signals.push(signal);
              signal.addEventListener('abort', () =>
                reject(new DOMException('Cancelado', 'AbortError')),
              );
            }),
        );

      vi.resetModules();
      const { appRoutes } = await import('../app/router');
      const router = createMemoryRouter(appRoutes, {
        initialEntries: ['/dashboard'],
      });
      render(<RouterProvider router={router} />);
      await tick(0);

      expect(screen.getByText('Cargando tus saldos…')).toBeTruthy();
      await tick(19_999);
      expect(screen.getByText('Cargando tus saldos…')).toBeTruthy();

      await tick(1);

      expect(signals[0].aborted).toBe(true);
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
      // La sesión sigue abierta: misma página, saludo y botón de salir.
      expect(router.state.location.pathname).toBe('/dashboard');
      expect(screen.getByRole('heading', { name: 'Hola, Ana' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
      expect(paths()).toEqual(['/auth/refresh', '/auth/me', '/wallet']);

      fetchMock.mockResolvedValueOnce(wallet());
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      await tick(0);

      expect(cards()).toHaveLength(4);
      expect(paths()).toEqual([
        '/auth/refresh',
        '/auth/me',
        '/wallet',
        '/wallet',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('si otra pestaña entra con otra cuenta, no muestra los saldos anteriores', async () => {
    await renderSignedIn();
    expect(screen.getByText('100.00')).toBeTruthy();

    const pendingRefresh = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pendingRefresh.promise);
    await act(async () => {
      new FakeChannel('studelyx-auth').postMessage({ type: 'signed-in' });
      await new Promise((done) => setTimeout(done, 0));
    });

    // Mientras comprueba quién es, no queda nada de la cuenta anterior.
    expect(screen.queryByText('100.00')).toBeNull();
    expect(screen.queryByText('Hola, Ana')).toBeNull();

    fetchMock
      .mockResolvedValueOnce(me('beto', 'Beto'))
      .mockResolvedValueOnce(
        wallet([balance('USD', '7.00000000')]),
      );
    await act(async () => {
      pendingRefresh.resolve(session('R-beto'));
      await new Promise((done) => setTimeout(done, 0));
    });
    await settle();

    expect(screen.getByRole('heading', { name: 'Hola, Beto' })).toBeTruthy();
    expect(screen.getByText('7.00')).toBeTruthy();
    expect(screen.queryByText('100.00')).toBeNull();
  });
});

describe('Layout privado', () => {
  it('solo enlaza a páginas que existen y cambia el tema', async () => {
    await renderSignedIn();

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toContain('/chat');
    for (const href of hrefs) {
      expect(['/dashboard', '/chat']).toContain(href);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('studelyx-theme')).toBe('dark');
    expect(
      (screen.getByAltText('Studelyx, billetera para estudiantes') as HTMLImageElement)
        .getAttribute('src'),
    ).toBe('/brand/studelyx-logo-dark.webp');
  });
});
