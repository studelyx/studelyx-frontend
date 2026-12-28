import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiRequest } from './api-client';

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), { status, headers });
}

async function catchApiError(request: Promise<unknown>): Promise<ApiError> {
  try {
    await request;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }

  throw new Error('La solicitud debía fallar.');
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:3000/api/');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('Cliente HTTP', () => {
  it('lee una respuesta JSON sin enviar cookies', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ status: 'ok' }));

    await expect(apiRequest('/health')).resolves.toEqual({ status: 'ok' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:3000/api/health');
    expect(init?.credentials).toBe('omit');
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
  });

  it('admite un 204 y envía cookies cuando se piden', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      apiRequest('/auth/logout', {
        method: 'POST',
        includeCredentials: true,
      }),
    ).resolves.toBeUndefined();

    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('include');
  });

  it('envía el cuerpo JSON y el token Bearer', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));

    await apiRequest('/prueba', {
      method: 'POST',
      body: { email: 'estudiante@example.com' },
      accessToken: 'token-de-prueba',
    });

    const init = fetchMock.mock.calls[0][1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Authorization')).toBe('Bearer token-de-prueba');
    expect(init?.body).toBe('{"email":"estudiante@example.com"}');
  });

  it('conserva estado, código y detalles del error', async () => {
    const details = [{ field: '', message: 'Datos no válidos.' }];
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: { code: 'VALIDATION_ERROR', message: 'Revisa', details } },
        400,
      ),
    );

    const error = await catchApiError(apiRequest('/prueba'));

    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual(details);
  });

  it('lee Retry-After en un 429', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Espera' } },
        429,
        { 'Retry-After': '240' },
      ),
    );

    const error = await catchApiError(apiRequest('/prueba'));

    expect(error.retryAfter).toBe(240);
  });

  it('distingue un fallo de red', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await catchApiError(apiRequest('/health'));

    expect(error.kind).toBe('network');
    expect(error.status).toBeUndefined();
  });

  it('tolera un error HTTP que no es JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 500 }));

    const error = await catchApiError(apiRequest('/health'));

    expect(error.kind).toBe('http');
    expect(error.code).toBe('UNKNOWN_ERROR');
  });

  it('rechaza una respuesta correcta que no es JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 200 }));

    const error = await catchApiError(apiRequest('/health'));

    expect(error.kind).toBe('invalid-response');
  });

  it('no llama al servidor si falta la URL', async () => {
    vi.stubEnv('VITE_API_URL', '');

    const error = await catchApiError(apiRequest('/health'));

    expect(error.kind).toBe('config');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
