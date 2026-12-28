import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import VerifyEmailPage from './VerifyEmailPage';

const fetchMock = vi.fn<typeof fetch>();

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

function failure(code: string, status: number, headers = {}) {
  return json({ error: { code, message: 'x' } }, status, headers);
}

// El servicio recuerda los tokens ya verificados: cada test usa uno propio.
let tokenCount = 0;
function newToken(): string {
  tokenCount += 1;
  return String(tokenCount).padStart(64, 'a');
}

function renderPage(search = '') {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[`/verify-email${search}`]}>
        <VerifyEmailPage />
      </MemoryRouter>
    </StrictMode>,
  );
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:3000/api');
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

  it('no llama al servidor si el enlace no trae token', () => {
    renderPage();

    expect(
      screen.getByRole('heading', { name: 'Enlace incompleto' }),
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('no llama al servidor si el token está cortado o mal escrito', () => {
    renderPage(`?token=${newToken().slice(1)}`);
    cleanup();
    renderPage(`?token=${newToken().toUpperCase()}`);

    expect(
      screen.getByRole('heading', { name: 'Enlace incompleto' }),
    ).toBeTruthy();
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
    expect(String(url)).toBe('http://localhost:3000/api/auth/verify-email');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ token });

    expect(
      screen.getByText('Tu correo electrónico fue verificado correctamente.'),
    ).toBeTruthy();
    expect(document.activeElement).toBe(heading);
  });

  it('explica cuando el enlace ya se usó o venció', async () => {
    fetchMock.mockResolvedValue(failure('INVALID_VERIFICATION_TOKEN', 400));
    renderPage(`?token=${newToken()}`);

    expect(
      await screen.findByRole('heading', { name: 'El enlace no es válido' }),
    ).toBeTruthy();
    expect(screen.getByText(/ya se usó o venció/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('respeta Retry-After antes de permitir otro intento', async () => {
    fetchMock.mockResolvedValue(
      failure('RATE_LIMIT_EXCEEDED', 429, { 'Retry-After': '120' }),
    );
    renderPage(`?token=${newToken()}`);

    const button = await screen.findByRole('button', { name: 'Espera 120 s' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/demasiados intentos/)).toBeTruthy();
  });

  it('muestra un mensaje claro si el servicio no está disponible', async () => {
    fetchMock.mockResolvedValue(failure('SERVICE_UNAVAILABLE', 503));
    renderPage(`?token=${newToken()}`);

    expect(
      await screen.findByText(
        'El servicio no está disponible. Inténtalo más tarde.',
      ),
    ).toBeTruthy();
  });

  it('permite reintentar después de un error de conexión', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(verified());
    renderPage(`?token=${newToken()}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('heading', { name: 'Correo verificado' }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('aclara que el correo pudo quedar verificado si el reintento lo rechaza', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(failure('INVALID_VERIFICATION_TOKEN', 400));
    renderPage(`?token=${newToken()}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByText(/ya se haya verificado en el intento anterior/),
    ).toBeTruthy();
  });
});
