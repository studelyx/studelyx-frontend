import { ApiError } from '../../services/api-client';

export const GENERIC_ERROR_MESSAGE =
  'No pudimos completar la solicitud. Inténtalo nuevamente.';

export interface FailureMessage {
  message: string;
  retryAfter?: number;
}

// Mensajes para los códigos que puede devolver cualquier endpoint.
// Cada pantalla traduce antes sus códigos propios y delega aquí el resto.
export function readCommonFailure(error: unknown): FailureMessage {
  if (!(error instanceof ApiError)) return { message: GENERIC_ERROR_MESSAGE };

  switch (error.code) {
    case 'RATE_LIMIT_EXCEEDED':
      return {
        message: 'Hiciste demasiados intentos. Espera antes de continuar.',
        retryAfter: error.retryAfter,
      };
    case 'NETWORK_ERROR':
      return {
        message:
          'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.',
      };
    case 'INVALID_RESPONSE':
      return {
        message:
          'No pudimos leer la respuesta del servidor. Inténtalo nuevamente.',
      };
    case 'SERVICE_UNAVAILABLE':
    case 'AUTH_UNAVAILABLE':
      return { message: 'El servicio no está disponible. Inténtalo más tarde.' };
    default:
      return { message: GENERIC_ERROR_MESSAGE };
  }
}
