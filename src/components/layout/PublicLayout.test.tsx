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

type SessionModule = typeof import('../../features/auth/session');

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

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 0));
  });

function paths() {
  return fetchMock.mock.calls.map(([url]) => String(url).replace(API, ''));
}

class SilentChannel {
  onmessage = null;
  postMessage() {}
  close() {}
}

let sessionModule: SessionModule;

async function renderAt(path: string) {
  vi.resetModules();
  const { appRoutes } = await import('../../app/router');
  sessionModule = await import('../../features/auth/session');
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });

  render(<RouterProvider router={router} />);
  await settle();
  return router;
}

async function renderSignedIn(path = '/') {
  fetchMock
    .mockResolvedValueOnce(session('R1'))
    .mockResolvedValueOnce(me('ana'));
  const router = await renderAt(path);
  fetchMock.mockClear();
  return router;
}

function header() {
  return screen.getByRole('banner');
}

async function clickSignOut() {
  fireEvent.click(within(header()).getByRole('button', { name: 'Cerrar sesión' }));
  await settle();
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('BroadcastChannel', SilentChannel);
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Encabezado y sesión', () => {
  it('sin sesión enlaza a /login, también en el menú móvil', async () => {
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));
    await renderAt('/');

    expect(
      within(header())
        .getByRole('link', { name: 'Iniciar sesión' })
        .getAttribute('href'),
    ).toBe('/login');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const mobile = screen.getByRole('navigation', { name: 'Navegación móvil' });
    expect(
      within(mobile)
        .getByRole('link', { name: 'Iniciar sesión' })
        .getAttribute('href'),
    ).toBe('/login');
  });

  it('mientras comprueba la sesión no muestra botones de sesión', async () => {
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);
    await renderAt('/');

    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();

    pending.resolve(failure('UNAUTHORIZED', 401));
    await settle();
  });

  it('con sesión muestra "Cerrar sesión" y quién entró en el menú móvil', async () => {
    await renderSignedIn();

    expect(within(header()).queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
    expect(within(header()).queryByRole('link', { name: 'Crear cuenta' })).toBeNull();
    expect(
      within(header()).getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const mobile = screen.getByRole('navigation', { name: 'Navegación móvil' });
    expect(within(mobile).getByText('ana@example.com')).toBeTruthy();
    expect(
      within(mobile).getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeTruthy();
  });

  it('cerrar sesión manda cookie y Bearer y lleva a /login con el aviso', async () => {
    const router = await renderSignedIn();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await clickSignOut();

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API}/auth/logout`);
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer R1');
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByText('Cerraste sesión.')).toBeTruthy();
  });

  it('si el servidor falla, no dice que cerró y la sesión sigue', async () => {
    const router = await renderSignedIn();
    fetchMock.mockResolvedValueOnce(failure('SERVICE_UNAVAILABLE', 503));

    await clickSignOut();

    expect(router.state.location.pathname).toBe('/');
    expect(
      screen.getByText('No pudimos cerrar la sesión. Inténtalo de nuevo.'),
    ).toBeTruthy();
    expect(screen.queryByText('Cerraste sesión.')).toBeNull();
    expect(
      within(header()).getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeTruthy();
  });

  it('con 401 no confirma el cierre pero deja este navegador sin sesión', async () => {
    const router = await renderSignedIn();
    fetchMock.mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await clickSignOut();

    expect(router.state.location.pathname).toBe('/login');
    expect(
      screen.getByText(/No pudimos confirmar el cierre en el servidor/),
    ).toBeTruthy();
    expect(screen.queryByText('Cerraste sesión.')).toBeNull();
  });

  it('un doble clic en "Cerrar sesión" manda un solo pedido', async () => {
    await renderSignedIn();
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    const button = within(header()).getByRole('button', { name: 'Cerrar sesión' });
    fireEvent.click(button);
    fireEvent.click(button);
    await settle();
    pending.resolve(new Response(null, { status: 204 }));
    await settle();

    expect(paths()).toEqual(['/auth/logout']);
  });

  it('si la sesión vence, lleva a /login y después vuelve donde estaba', async () => {
    const router = await renderSignedIn('/registro');
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await act(async () => {
      await sessionModule.authorizedRequest('/wallets').catch(() => undefined);
    });
    await settle();

    expect(router.state.location.pathname).toBe('/login');
    expect(
      screen.getByText('Tu sesión terminó. Vuelve a iniciar sesión.'),
    ).toBeTruthy();

    fetchMock.mockResolvedValueOnce(
      json(
        {
          data: {
            user: user('ana'),
            accessToken: 'L2',
            expiresIn: 900,
            tokenType: 'Bearer',
          },
        },
        200,
      ),
    );
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'una frase larga y segura' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await settle();

    expect(router.state.location.pathname).toBe('/registro');
  });
});
