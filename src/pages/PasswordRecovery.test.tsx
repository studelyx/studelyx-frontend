import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

const API = 'http://localhost:3000/api';
const NEW_PASSWORD = 'otra frase larga y segura';
const GENERIC =
  'Si existe una cuenta elegible asociada a este correo, podrás recibir un enlace para restablecer tu contraseña.';
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status: number, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

const failure = (
  code: string,
  status: number,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
) => json({ error: { code, message: 'x', ...extra } }, status, headers);
const noSession = () => failure('UNAUTHORIZED', 401);
const accepted = () => json({ data: { message: GENERIC } }, 202);
const resetDone = () =>
  json({ data: { message: 'Contraseña actualizada.', passwordReset: true } }, 200);

function newToken() {
  return Array.from({ length: 64 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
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

function calls() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    path: String(url).replace(API, ''),
    credentials: init?.credentials,
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  }));
}

class FakeChannel {
  static posted: unknown[] = [];
  onmessage = null;
  postMessage(data: unknown) {
    FakeChannel.posted.push(data);
  }
  close() {}
}

async function renderAt(path: string) {
  vi.resetModules();
  const { appRoutes } = await import('../app/router');
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });

  render(<RouterProvider router={router} />);
  await settle();
  return router;
}

function typeIn(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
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
  vi.restoreAllMocks();
  FakeChannel.posted = [];
});

describe('/forgot-password', () => {
  it('envía el correo y muestra la respuesta genérica, sin cookies', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/forgot-password');
    fetchMock.mockResolvedValueOnce(accepted());

    typeIn('Correo electrónico', '  ana@example.com ');
    click('Enviarme el enlace');
    await settle();

    expect(calls()[1]).toEqual({
      path: '/auth/forgot-password',
      credentials: 'omit',
      body: { email: 'ana@example.com' },
    });
    expect(screen.getByRole('status').textContent).toBe(GENERIC);
  });

  it('valida el correo antes de enviar', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/forgot-password');

    typeIn('Correo electrónico', 'no-es-correo');
    click('Enviarme el enlace');
    await settle();

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
    expect(document.activeElement?.id).toBe('forgot-email');
    expect(calls()).toHaveLength(1);
  });

  it('con demasiados intentos espera lo que pide el servidor', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/forgot-password');
    fetchMock.mockResolvedValueOnce(
      failure('RATE_LIMIT_EXCEEDED', 429, {}, { 'Retry-After': '45' }),
    );

    typeIn('Correo electrónico', 'ana@example.com');
    click('Enviarme el enlace');
    await settle();

    const button = screen.getByRole('button', { name: 'Espera 45 s' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/demasiados intentos/)).toBeTruthy();
  });

  it.each([
    ['SERVICE_UNAVAILABLE', () => Promise.resolve(failure('SERVICE_UNAVAILABLE', 503)), 'El servicio no está disponible. Inténtalo más tarde.'],
    ['red', () => Promise.reject(new TypeError('Failed to fetch')), 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.'],
  ])('con %s muestra un mensaje claro', async (_name, answer, message) => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/forgot-password');
    fetchMock.mockImplementationOnce(answer);

    typeIn('Correo electrónico', 'ana@example.com');
    click('Enviarme el enlace');
    await settle();

    expect(screen.getByRole('alert').textContent).toBe(message);
  });
});

describe('/reset-password', () => {
  it('sin token muestra el enlace inválido y no llama al servidor', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt('/reset-password');

    expect(screen.getByRole('heading', { name: 'El enlace no es válido' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Pedir un enlace nuevo' }).getAttribute('href'),
    ).toBe('/forgot-password');
    expect(calls().map((call) => call.path)).toEqual(['/auth/refresh']);
  });

  it('con un token mal formado lo saca de la URL', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt('/reset-password?token=abc');

    expect(screen.getByRole('heading', { name: 'El enlace no es válido' })).toBeTruthy();
    expect(router.state.location.search).toBe('');
  });

  it('valida la contraseña antes de enviar', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt(`/reset-password?token=${newToken()}`);

    typeIn('Contraseña nueva', 'corta');
    expect(screen.getByText('Te faltan 10 caracteres.')).toBeTruthy();
    click('Guardar contraseña nueva');
    await settle();

    expect(screen.getByRole('alert').textContent).toBe('Usa al menos 15 caracteres.');
    expect(document.activeElement?.id).toBe('reset-password');
    expect(calls()).toHaveLength(1);
  });

  it('al cambiarla descarta la sesión, avisa a las otras pestañas y va a /login', async () => {
    const logs = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'info'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
    ];
    const token = newToken();
    // Había una sesión abierta en esta pestaña.
    fetchMock
      .mockResolvedValueOnce(
        json({ data: { accessToken: 'R1', expiresIn: 900, tokenType: 'Bearer' } }, 200),
      )
      .mockResolvedValueOnce(
        json(
          {
            data: {
              id: 'ana',
              publicId: 'p',
              email: 'ana@example.com',
              firstName: null,
              lastName: null,
              nickname: null,
              phoneNumber: '+51999888777',
              countryCode: 'PE',
              emailVerifiedAt: 'x',
              createdAt: 'x',
            },
          },
          200,
        ),
      );
    const router = await renderAt(`/reset-password?token=${token}`);
    fetchMock.mockResolvedValueOnce(resetDone());

    typeIn('Contraseña nueva', NEW_PASSWORD);
    click('Guardar contraseña nueva');
    await settle();

    expect(calls()[2]).toEqual({
      path: '/auth/reset-password',
      credentials: 'omit',
      body: { token, newPassword: NEW_PASSWORD },
    });
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
    expect(
      screen.getByText('Cambiaste tu contraseña. Inicia sesión con la nueva.'),
    ).toBeTruthy();
    // No inició sesión sola: queda el formulario de login.
    expect(screen.getByLabelText('Contraseña')).toBeTruthy();
    expect(FakeChannel.posted).toEqual([{ type: 'signed-out' }]);
    for (const log of logs) {
      expect(JSON.stringify(log.mock.calls)).not.toContain(token);
    }
  });

  it('con el enlace vencido o usado lo saca de la URL y ofrece uno nuevo', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt(`/reset-password?token=${newToken()}`);
    fetchMock.mockResolvedValueOnce(failure('INVALID_PASSWORD_RESET_TOKEN', 400));

    typeIn('Contraseña nueva', NEW_PASSWORD);
    click('Guardar contraseña nueva');
    await settle();

    expect(screen.getByRole('heading', { name: 'El enlace no es válido' })).toBeTruthy();
    expect(router.state.location.search).toBe('');
    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeTruthy();
  });

  it('muestra junto al campo si el servidor rechaza la contraseña', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt(`/reset-password?token=${newToken()}`);
    fetchMock.mockResolvedValueOnce(
      failure('VALIDATION_ERROR', 400, {
        details: [{ field: 'newPassword', message: 'Contraseña no aceptada.' }],
      }),
    );

    typeIn('Contraseña nueva', NEW_PASSWORD);
    click('Guardar contraseña nueva');
    await settle();

    expect(screen.getByText('Contraseña no aceptada.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'El enlace no es válido' })).toBeNull();
  });

  it('si el rechazo llega sin detalle del campo, conserva el enlace', async () => {
    const token = newToken();
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt(`/reset-password?token=${token}`);
    fetchMock.mockResolvedValueOnce(failure('VALIDATION_ERROR', 400));

    typeIn('Contraseña nueva', NEW_PASSWORD);
    click('Guardar contraseña nueva');
    await settle();

    expect(screen.getByRole('alert').textContent).toBe(
      'El servidor no aceptó esta contraseña. Prueba con otra.',
    );
    expect(screen.queryByRole('heading', { name: 'El enlace no es válido' })).toBeNull();
    expect(router.state.location.search).toBe(`?token=${token}`);
  });

  it('con demasiados intentos espera y conserva el enlace', async () => {
    const token = newToken();
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt(`/reset-password?token=${token}`);
    fetchMock.mockResolvedValueOnce(
      failure('RATE_LIMIT_EXCEEDED', 429, {}, { 'Retry-After': '20' }),
    );

    typeIn('Contraseña nueva', NEW_PASSWORD);
    click('Guardar contraseña nueva');
    await settle();

    expect(
      (screen.getByRole('button', { name: 'Espera 20 s' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(router.state.location.search).toBe(`?token=${token}`);
  });

  it.each([
    ['SERVICE_UNAVAILABLE', () => Promise.resolve(failure('SERVICE_UNAVAILABLE', 503)), 'El servicio no está disponible. Inténtalo más tarde.'],
    ['red', () => Promise.reject(new TypeError('Failed to fetch')), 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.'],
  ])('con %s avisa y deja reintentar', async (_name, answer, message) => {
    fetchMock.mockResolvedValueOnce(noSession());
    const router = await renderAt(`/reset-password?token=${newToken()}`);
    fetchMock.mockImplementationOnce(answer);

    typeIn('Contraseña nueva', NEW_PASSWORD);
    click('Guardar contraseña nueva');
    await settle();

    expect(screen.getByRole('alert').textContent).toBe(message);

    fetchMock.mockResolvedValueOnce(resetDone());
    click('Guardar contraseña nueva');
    await settle();

    expect(calls().filter((call) => call.path === '/auth/reset-password')).toHaveLength(2);
    expect(router.state.location.pathname).toBe('/login');
  });

  it('un doble envío manda un solo pedido', async () => {
    fetchMock.mockResolvedValueOnce(noSession());
    await renderAt(`/reset-password?token=${newToken()}`);
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    typeIn('Contraseña nueva', NEW_PASSWORD);
    const form = screen.getByLabelText('Contraseña nueva').closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await settle();
    pending.resolve(resetDone());
    await settle();

    expect(calls().filter((call) => call.path === '/auth/reset-password')).toHaveLength(1);
  });
});
