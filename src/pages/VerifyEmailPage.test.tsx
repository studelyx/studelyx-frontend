import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';

import VerifyEmailPage from './VerifyEmailPage';

const fetchMock = vi.fn<typeof fetch>();

const API = 'http://localhost:3000/api';
const INVALID_HEADING = 'El enlace no es válido';
const MAYBE_VERIFIED = /es posible que tu cuenta ya esté verificada/i;

function json(body: unknown, status: number, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

function verified() {
  return json(
    {
      data: {
        emailVerified: true,
        message: 'Tu correo electrónico fue verificado correctamente.',
      },
    },
    200,
  );
}

function accepted() {
  return json({ data: { message: 'Si corresponde, enviaremos un enlace.' } }, 202);
}

function failure(code: string, status: number, headers = {}) {
  return json({ error: { code, message: 'x' } }, status, headers);
}

function networkError() {
  return new TypeError('Failed to fetch');
}

// El servicio recuerda los tokens ya verificados: cada test usa uno propio.
let tokenCount = 0;
function newToken(): string {
  tokenCount += 1;
  return String(tokenCount).padStart(64, 'a');
}

// Muestra la query actual para comprobar qué queda en la URL.
// Usa span: <output> tiene rol "status" y chocaría con el mensaje de carga.
function LocationProbe() {
  return <span data-testid="search">{useLocation().search}</span>;
}

function currentSearch() {
  return screen.getByTestId('search').textContent;
}

function renderPage(search = '') {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[`/verify-email${search}`]}>
        <VerifyEmailPage />
        <LocationProbe />
      </MemoryRouter>
    </StrictMode>,
  );
}

function requestResend(email: string) {
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar otro enlace' }));
}

// Solo enlaza al inicio y a /login: nada de rutas que no existen.
function expectOnlyHomeAndLoginLinks() {
  const hrefs = screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));

  expect(hrefs).toContain('/login');
  for (const href of hrefs) {
    expect(['/', '/login']).toContain(href);
  }
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Página de verificación de correo', () => {
  it('avisa que falta configurar la API sin llamar al servidor', () => {
    vi.stubEnv('VITE_API_URL', '');
    renderPage(`?token=${newToken()}`);

    expect(
      screen.getByRole('heading', { name: 'Verificación en preparación' }),
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sin token no llama al servidor y ofrece pedir otro enlace', () => {
    renderPage();

    expect(
      screen.getByRole('heading', { name: 'Enlace incompleto' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Pedir otro enlace' }),
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('con un token cortado o mal escrito no llama al servidor y ofrece pedir otro enlace', () => {
    for (const token of [newToken().slice(1), newToken().toUpperCase()]) {
      renderPage(`?token=${token}`);

      expect(
        screen.getByRole('heading', { name: 'Enlace incompleto' }),
      ).toBeTruthy();
      expect(
        screen.getByRole('heading', { name: 'Pedir otro enlace' }),
      ).toBeTruthy();
      cleanup();
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('verifica con un solo envío aunque StrictMode repita el efecto', async () => {
    const token = newToken();
    fetchMock.mockResolvedValue(verified());
    renderPage(`?token=${token}`);

    expect(screen.getByRole('status').textContent).toContain(
      'Estamos confirmando tu correo',
    );

    const heading = await screen.findByRole('heading', {
      name: 'Correo verificado',
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API}/auth/verify-email`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ token });
    expect(document.activeElement).toBe(heading);
  });

  it('tras verificar quita el token de la URL y mantiene el resultado', async () => {
    fetchMock.mockResolvedValue(verified());
    renderPage(`?token=${newToken()}`);

    await screen.findByRole('heading', { name: 'Correo verificado' });

    await waitFor(() => expect(currentSearch()).toBe(''));
    expect(
      screen.getByRole('heading', { name: 'Correo verificado' }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('con un enlace rechazado quita el token de la URL', async () => {
    fetchMock.mockResolvedValue(failure('INVALID_VERIFICATION_TOKEN', 400));
    renderPage(`?token=${newToken()}`);

    await screen.findByRole('heading', { name: INVALID_HEADING });

    await waitFor(() => expect(currentSearch()).toBe(''));
    expect(
      screen.getByRole('heading', { name: INVALID_HEADING }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('ante un fallo temporal conserva el token en la URL', async () => {
    const token = newToken();
    fetchMock.mockResolvedValue(failure('SERVICE_UNAVAILABLE', 503));
    renderPage(`?token=${token}`);

    await screen.findByRole('button', { name: 'Reintentar' });

    expect(currentSearch()).toBe(`?token=${token}`);
  });

  it('no inicia sesión: no manda cookies y ofrece ir a /login', async () => {
    fetchMock.mockResolvedValue(verified());
    renderPage(`?token=${newToken()}`);

    await screen.findByRole('heading', { name: 'Correo verificado' });

    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('omit');
    expect(screen.getByText(/no inicia sesión/)).toBeTruthy();
    expectOnlyHomeAndLoginLinks();
  });

  it('si el enlace se usó o venció avisa que la cuenta puede estar verificada', async () => {
    fetchMock.mockResolvedValue(failure('INVALID_VERIFICATION_TOKEN', 400));
    renderPage(`?token=${newToken()}`);

    expect(
      await screen.findByRole('heading', { name: INVALID_HEADING }),
    ).toBeTruthy();
    expect(screen.getByText(/ya se usó o venció/)).toBeTruthy();
    expect(screen.getAllByText(MAYBE_VERIFIED).length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: 'Pedir otro enlace' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expectOnlyHomeAndLoginLinks();
  });

  it('demasiados intentos no se muestra como enlace inválido', async () => {
    fetchMock.mockResolvedValue(
      failure('RATE_LIMIT_EXCEEDED', 429, { 'Retry-After': '120' }),
    );
    renderPage(`?token=${newToken()}`);

    const button = await screen.findByRole('button', { name: 'Espera 120 s' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/demasiados intentos/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: INVALID_HEADING })).toBeNull();
  });

  it('el servicio caído no se muestra como enlace inválido', async () => {
    fetchMock.mockResolvedValue(failure('SERVICE_UNAVAILABLE', 503));
    renderPage(`?token=${newToken()}`);

    expect(
      await screen.findByText(
        'El servicio no está disponible. Inténtalo más tarde.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: INVALID_HEADING })).toBeNull();
  });

  it('un error de red no se muestra como enlace inválido', async () => {
    fetchMock.mockRejectedValue(networkError());
    renderPage(`?token=${newToken()}`);

    expect(
      await screen.findByRole('button', { name: 'Reintentar' }),
    ).toBeTruthy();
    expect(screen.getByText(/No pudimos conectar con el servidor/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: INVALID_HEADING })).toBeNull();
  });

  it('Reintentar envía un pedido nuevo y no reutiliza el que falló', async () => {
    const token = newToken();
    fetchMock
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(verified());
    renderPage(`?token=${token}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));

    // Si se reutilizara la promesa fallida, habría un solo fetch y la
    // pantalla volvería a mostrar el error en lugar del éxito.
    expect(
      await screen.findByRole('heading', { name: 'Correo verificado' }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [url, init] of fetchMock.mock.calls) {
      expect(String(url)).toBe(`${API}/auth/verify-email`);
      expect(JSON.parse(String(init?.body))).toEqual({ token });
    }
  });
});

describe('Pedir otro enlace de verificación', () => {
  it('envía el correo y mantiene visible el aviso de cuenta ya verificada', async () => {
    fetchMock
      .mockResolvedValueOnce(failure('INVALID_VERIFICATION_TOKEN', 400))
      .mockResolvedValueOnce(accepted());
    renderPage(`?token=${newToken()}`);

    await screen.findByRole('heading', { name: INVALID_HEADING });
    requestResend('  ana@example.com ');

    expect(
      await screen.findByText('Si corresponde, enviaremos un enlace.'),
    ).toBeTruthy();

    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toBe(`${API}/auth/resend-verification`);
    expect(init?.credentials).toBe('omit');
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'ana@example.com',
    });

    // El backend responde igual si la cuenta ya estaba verificada.
    expect(screen.getAllByText(MAYBE_VERIFIED).length).toBeGreaterThan(0);
  });

  it('valida el correo antes de llamar al servidor', () => {
    renderPage();
    requestResend('ana@');

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
    expect(
      screen.getByLabelText('Correo electrónico').getAttribute('aria-invalid'),
    ).toBe('true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('evita el doble envío', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => {}));
    const { container } = renderPage();
    requestResend('ana@example.com');
    fireEvent.submit(container.querySelector('form')!);

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('respeta Retry-After', async () => {
    fetchMock.mockResolvedValue(
      failure('RATE_LIMIT_EXCEEDED', 429, { 'Retry-After': '60' }),
    );
    renderPage();
    requestResend('ana@example.com');

    const button = await screen.findByRole('button', { name: 'Espera 60 s' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/demasiados intentos/)).toBeTruthy();
  });
});
