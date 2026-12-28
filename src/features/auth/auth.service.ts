import { apiRequest } from '../../services/api-client';
import type {
  ApiData,
  MessageData,
  RegisterData,
  RegisterRequest,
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
