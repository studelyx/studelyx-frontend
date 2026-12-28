import { describe, expect, it } from 'vitest';

import { ApiError } from '../../services/api-client';
import { GENERIC_ERROR_MESSAGE, readCommonFailure } from './auth.errors';

describe('Mensajes de error comunes', () => {
  it('conserva la espera indicada por el servidor', () => {
    const error = new ApiError({
      kind: 'http',
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'x',
      retryAfter: 60,
    });

    expect(readCommonFailure(error).retryAfter).toBe(60);
  });

  it('no muestra el texto técnico de errores desconocidos', () => {
    const unknownCode = new ApiError({
      kind: 'http',
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'stack trace',
    });

    expect(readCommonFailure(unknownCode).message).toBe(GENERIC_ERROR_MESSAGE);
    expect(readCommonFailure(new Error('boom')).message).toBe(
      GENERIC_ERROR_MESSAGE,
    );
  });
});
