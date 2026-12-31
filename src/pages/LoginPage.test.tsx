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

type SessionModule = typeof import('../features/auth/session');

const API = 'http://localhost:3000/api';
const PASSWORD = 'una frase larga y segura';
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status: number, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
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
const loggedIn = (id = 'ana') =>
  json(
    {
      data: {
        user: user(id),
        accessToken: 'L1',
        expiresIn: 900,
        tokenType: 'Bearer',
      },
    },
    200,
  );
const failure = (
  code: string,
  status: number,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
) => json({ error: { code, message: 'x', ...extra } }, status, headers);
const noSession = () => failure('UNAUTHORIZED', 401);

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

async function renderAt(path: string, state?: unknown) {
  // Rutas y sesión nuevas en cada test, como una pestaña recién abierta.
  vi.resetModules();
  const { appRoutes } = await import('../app/router');
  sessionModule = await import('../features/auth/session');
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [{ pathname: path, state }],
  });

  render(<RouterProvider router={router} />);
  await settle();
  return router;
}

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: password },
  });
}

async function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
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

describe('Página /login', () => {
  it('muestra el formulario con autocompletado y enlaces a crear cuenta y recuperar', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');

    expect(
      screen.getByRole('heading', { level: 1, name: /Inicia sesión/ }),
    ).toBeTruthy();
    expect(
      screen.getByLabelText('Correo electrónico').getAttribute('autocomplete'),
    ).toBe('email');
    const passwordInput = screen.getByLabelText('Contraseña');
    expect(passwordInput.getAttribute('autocomplete')).toBe('current-password');
    expect(passwordInput.getAttribute('type')).toBe('password');
    expect(
      screen.getByRole('button', { name: 'Mostrar contraseña' }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('main'))
        .getByRole('link', { name: 'Crear cuenta' })
        .getAttribute('href'),
    ).toBe('/registro');
    expect(
      screen
        .getByRole('link', { name: '¿Olvidaste tu contraseña?' })
        .getAttribute('href'),
    ).toBe('/forgot-password');
    // Primera visita sin cookie: ningún aviso de sesión terminada.
    expect(screen.queryByText(/Tu sesión terminó/)).toBeNull();
  });

  it('valida antes de enviar y lleva el foco al primer error', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');

    fill('no-es-correo', 'corta');
    await submit();

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
    expect(
      screen.getByText('La contraseña tiene de 15 a 128 caracteres.'),
    ).toBeTruthy();
    expect(document.activeElement?.id).toBe('login-email');
    expect(paths()).toEqual(['/auth/refresh']);
  });

  it('con datos correctos inicia sesión y va al dashboard', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt('/login');
    fetchMock.mockResolvedValueOnce(loggedIn());

    fill('  ana@example.com ', PASSWORD);
    await submit();

    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toBe(`${API}/auth/login`);
    expect(init?.credentials).toBe('include');
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'ana@example.com',
      password: PASSWORD,
    });
    expect(router.state.location.pathname).toBe('/dashboard');
  });

  it('vuelve a la ruta interna que lo mandó a /login', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt('/login', { from: '/registro' });
    fetchMock.mockResolvedValueOnce(loggedIn());

    fill('ana@example.com', PASSWORD);
    await submit();

    expect(router.state.location.pathname).toBe('/registro');
  });

  it('mientras envía bloquea el botón y no manda dos veces', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    fill('ana@example.com', PASSWORD);
    const form = screen
      .getByRole('button', { name: 'Iniciar sesión' })
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await settle();

    const button = screen.getByRole('button', { name: 'Iniciando sesión…' });
    // El fieldset bloquea el botón y los campos mientras envía.
    expect(button.matches(':disabled')).toBe(true);
    expect(paths().filter((path) => path === '/auth/login')).toHaveLength(1);

    pending.resolve(failure('INVALID_CREDENTIALS', 401));
    await settle();
    // Tampoco sale un segundo login cuando termina el primero.
    expect(paths().filter((path) => path === '/auth/login')).toHaveLength(1);
  });

  it('con credenciales incorrectas conserva el correo y enfoca el error', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');
    fetchMock.mockResolvedValueOnce(failure('INVALID_CREDENTIALS', 401));

    fill('ana@example.com', PASSWORD);
    await submit();

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('Correo o contraseña incorrectos.');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.firstElementChild).toBe(alert);
    expect(
      (screen.getByLabelText('Correo electrónico') as HTMLInputElement).value,
    ).toBe('ana@example.com');
  });

  it('con el correo sin verificar ofrece pedir otro enlace', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');
    fetchMock.mockResolvedValueOnce(failure('EMAIL_NOT_VERIFIED', 403));

    fill('ana@example.com', PASSWORD);
    await submit();

    expect(screen.getByText(/Tu correo todavía no está verificado/)).toBeTruthy();

    fetchMock.mockResolvedValueOnce(
      json({ data: { message: 'Si la cuenta existe, enviamos un enlace.' } }, 202),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Enviarme otro enlace' }));
    await settle();

    const [url, init] = fetchMock.mock.calls[2];
    expect(String(url)).toBe(`${API}/auth/resend-verification`);
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'ana@example.com' });
    expect(
      screen.getByText('Si la cuenta existe, enviamos un enlace.'),
    ).toBeTruthy();
  });

  it.each([
    ['ACCOUNT_DISABLED', 403, 'Esta cuenta no está habilitada para iniciar sesión.'],
    [
      'ORIGIN_NOT_ALLOWED',
      403,
      'No es posible iniciar sesión desde esta dirección de la aplicación.',
    ],
    [
      'SERVICE_UNAVAILABLE',
      503,
      'El servicio no está disponible. Inténtalo más tarde.',
    ],
  ])('muestra un mensaje claro con %s', async (code, status, message) => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');
    fetchMock.mockResolvedValueOnce(failure(code, status));

    fill('ana@example.com', PASSWORD);
    await submit();

    expect(screen.getByRole('alert').textContent).toBe(message);
  });

  it('con demasiados intentos espera lo que pide el servidor', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');
    fetchMock.mockResolvedValueOnce(
      failure('RATE_LIMIT_EXCEEDED', 429, {}, { 'Retry-After': '30' }),
    );

    fill('ana@example.com', PASSWORD);
    await submit();

    const button = screen.getByRole('button', { name: 'Espera 30 s' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('muestra junto a cada campo los errores del servidor', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/login');
    fetchMock.mockResolvedValueOnce(
      failure('VALIDATION_ERROR', 400, {
        details: [{ field: 'email', message: 'Correo no aceptado.' }],
      }),
    );

    fill('ana@example.com', PASSWORD);
    await submit();

    expect(screen.getByText('Correo no aceptado.')).toBeTruthy();
    expect(document.activeElement?.id).toBe('login-email');
  });

  it('con la sesión ya iniciada no muestra el formulario', async () => {
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(json({ data: user('ana') }, 200));
    const router = await renderAt('/login');

    expect(router.state.location.pathname).toBe('/dashboard');
    expect(screen.queryByLabelText('Contraseña')).toBeNull();
  });

  it('si no pudo comprobar la sesión, deja entrar y reintentar', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await renderAt('/login');

    expect(screen.getByText(/No pudimos comprobar si ya tenías/)).toBeTruthy();
    expect(screen.getByLabelText('Contraseña')).toBeTruthy();

    fetchMock.mockResolvedValueOnce(noSession());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await settle();

    expect(screen.queryByText(/No pudimos comprobar si ya tenías/)).toBeNull();
  });

  it('el aviso de sesión terminada se muestra una sola vez', async () => {
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(json({ data: user('ana') }, 200));
    const router = await renderAt('/');
    fetchMock
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401))
      .mockResolvedValueOnce(failure('UNAUTHORIZED', 401));

    await act(async () => {
      await sessionModule.authorizedRequest('/wallets').catch(() => undefined);
    });
    await act(() => router.navigate('/login'));
    expect(
      screen.getByText('Tu sesión terminó. Vuelve a iniciar sesión.'),
    ).toBeTruthy();

    await act(() => router.navigate('/'));
    await act(() => router.navigate('/login'));
    expect(screen.queryByText(/Tu sesión terminó/)).toBeNull();
  });

  it('sin VITE_API_URL avisa que está en preparación', async () => {
    vi.stubEnv('VITE_API_URL', '');
    await renderAt('/login');

    expect(screen.getByText('Inicio de sesión en preparación')).toBeTruthy();
    expect(screen.queryByLabelText('Contraseña')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
