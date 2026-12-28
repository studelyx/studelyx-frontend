import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { verifyEmail } from './auth.service';

const fetchMock = vi.fn<typeof fetch>();

function verified() {
  return new Response(
    JSON.stringify({ data: { emailVerified: true, message: 'Listo.' } }),
    { status: 200 },
  );
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:3000/api');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('verifyEmail', () => {
  it('comparte la petición si se llama dos veces con el mismo token', async () => {
    fetchMock.mockResolvedValue(verified());
    const token = 'c'.repeat(64);

    const [first, second] = await Promise.all([
      verifyEmail(token),
      verifyEmail(token),
    ]);

    expect(first).toBe(second);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('descarta la petición fallida para que el reintento sea nuevo', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(verified());
    const token = 'd'.repeat(64);

    await expect(verifyEmail(token)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
    await expect(verifyEmail(token)).resolves.toMatchObject({
      emailVerified: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
