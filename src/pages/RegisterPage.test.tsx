import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import RegisterPage from './RegisterPage';

const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status: number, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

function created(emailVerificationSent = true) {
  return json(
    { data: { user: { email: 'ana@example.com' }, emailVerificationSent } },
    201,
  );
}

function renderPage() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function submitValidForm() {
  fill('Correo electrónico', 'ana@example.com');
  fill('Contraseña', 'una frase larga y segura');
  fill('País', 'PE');
  fill('Número de teléfono', '999 888 777');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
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

describe('Página de registro', () => {
  it('no muestra el formulario si falta la URL de la API', () => {
    vi.stubEnv('VITE_API_URL', '');
    renderPage();

    expect(screen.getByText('Registro en preparación')).toBeTruthy();
    expect(screen.queryByLabelText('Contraseña')).toBeNull();
  });

  it('valida antes de llamar al servidor', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('indica cuántos caracteres faltan', () => {
    renderPage();

    fill('Contraseña', '12345678');
    expect(screen.getByText('Te faltan 7 caracteres.')).toBeTruthy();

    fill('Contraseña', 'una frase larga y segura');
    expect(screen.getByText('Longitud correcta.')).toBeTruthy();
  });

  it('muestra y oculta la contraseña', () => {
    renderPage();
    const input = screen.getByLabelText('Contraseña') as HTMLInputElement;

    expect(input.type).toBe('password');
    fireEvent.click(
      screen.getByRole('button', { name: 'Mostrar contraseña' }),
    );
    expect(input.type).toBe('text');
    fireEvent.click(
      screen.getByRole('button', { name: 'Ocultar contraseña' }),
    );
    expect(input.type).toBe('password');
  });

  it('envía solo los datos necesarios y confirma la cuenta', async () => {
    fetchMock.mockResolvedValue(created());
    renderPage();
    submitValidForm();

    expect(
      await screen.findByRole('heading', { name: 'Cuenta creada' }),
    ).toBeTruthy();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      email: 'ana@example.com',
      password: 'una frase larga y segura',
      countryCode: 'PE',
      phoneNumber: '+51999888777',
    });
  });

  it('muestra el correo duplicado junto a su campo', async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: 'EMAIL_TAKEN', message: 'x' } }, 409),
    );
    renderPage();
    submitValidForm();

    expect(
      await screen.findByText('Este correo ya está registrado.'),
    ).toBeTruthy();
    expect(
      screen.getByLabelText('Correo electrónico').getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('evita el doble envío', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => {}));
    const { container } = renderPage();
    submitValidForm();
    fireEvent.submit(container.querySelector('form')!);

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('respeta Retry-After', async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: 'RATE_LIMIT_EXCEEDED', message: 'x' } }, 429, {
        'Retry-After': '240',
      }),
    );
    renderPage();
    submitValidForm();

    const button = await screen.findByRole('button', { name: 'Espera 240 s' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('reenvía el correo sin repetir el registro', async () => {
    fetchMock
      .mockResolvedValueOnce(created(false))
      .mockResolvedValueOnce(
        json({ data: { message: 'Solicitud recibida.' } }, 202),
      );
    renderPage();
    submitValidForm();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Reenviar correo' }),
    );

    expect(await screen.findByText('Solicitud recibida.')).toBeTruthy();
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      '/auth/resend-verification',
    );
  });

  it('enlaza a /login desde el formulario y desde "Cuenta creada"', async () => {
    renderPage();

    expect(
      screen.getByRole('link', { name: 'Inicia sesión' }).getAttribute('href'),
    ).toBe('/login');

    fetchMock.mockResolvedValue(created());
    submitValidForm();
    await screen.findByRole('heading', { name: 'Cuenta creada' });

    expect(
      screen.getByRole('link', { name: 'inicia sesión' }).getAttribute('href'),
    ).toBe('/login');
  });
});
