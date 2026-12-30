import { apiRequest } from '../../services/api-client';
import type {
  ApiData,
  MessageData,
  RegisterData,
  RegisterRequest,
  ResetPasswordData,
  VerifyEmailData,
} from './auth.types';

export function isApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_URL);
}

export async function registerUser(
  payload: RegisterRequest,
): Promise<RegisterData> {
  const response = await apiRequest<ApiData<RegisterData>>('/auth/register', {
    method: 'POST',
    body: payload,
  });

  return response.data;
}

export async function resendVerification(email: string): Promise<MessageData> {
  const response = await apiRequest<ApiData<MessageData>>(
    '/auth/resend-verification',
    { method: 'POST', body: { email } },
  );

  return response.data;
}

// Peticiones de verificación en curso o ya resueltas, una por token.
// StrictMode monta los efectos dos veces en desarrollo y el token sirve una
// sola vez: un segundo POST respondería "enlace inválido" aunque el primero
// haya funcionado. Si la petición falla, se libera para poder reintentar.
const verifications = new Map<string, Promise<VerifyEmailData>>();

export function verifyEmail(token: string): Promise<VerifyEmailData> {
  const existing = verifications.get(token);
  if (existing) return existing;

  const request = apiRequest<ApiData<VerifyEmailData>>('/auth/verify-email', {
    method: 'POST',
    body: { token },
  }).then((response) => response.data);

  verifications.set(token, request);
  request.catch(() => verifications.delete(token));

  return request;
}

export async function requestPasswordReset(email: string): Promise<MessageData> {
  const response = await apiRequest<ApiData<MessageData>>(
    '/auth/forgot-password',
    { method: 'POST', body: { email } },
  );

  return response.data;
}

// No inicia sesión: el backend revoca todas las sesiones anteriores.
export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<ResetPasswordData> {
  const response = await apiRequest<ApiData<ResetPasswordData>>(
    '/auth/reset-password',
    { method: 'POST', body: { token, newPassword } },
  );

  return response.data;
}
