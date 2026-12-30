export type ApiErrorKind = 'http' | 'network' | 'invalid-response' | 'config';

export interface ApiErrorDetail {
  field: string;
  message: string;
}

interface ApiErrorOptions {
  kind: ApiErrorKind;
  code: string;
  message: string;
  status?: number;
  details?: ApiErrorDetail[];
  retryAfter?: number;
}

// Todos los fallos del cliente llegan a las pantallas con esta misma forma.
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly code: string;
  readonly status?: number;
  readonly details: ApiErrorDetail[];
  readonly retryAfter?: number;

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = 'ApiError';
    this.kind = options.kind;
    this.code = options.code;
    this.status = options.status;
    this.details = options.details ?? [];
    this.retryAfter = options.retryAfter;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST';
  body?: object;
  accessToken?: string;
  // Solo login, refresh y logout necesitan la cookie.
  includeCredentials?: boolean;
  // Permite cancelar el pedido, por ejemplo al vencer un límite de tiempo.
  // Un pedido cancelado llega como error de red.
  signal?: AbortSignal;
}

function networkError(): ApiError {
  return new ApiError({
    kind: 'network',
    code: 'NETWORK_ERROR',
    message: 'No pudimos conectar con el servidor.',
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDetail(value: unknown): value is ApiErrorDetail {
  return (
    isRecord(value) &&
    typeof value.field === 'string' &&
    typeof value.message === 'string'
  );
}

function readRetryAfter(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After'));

  return Number.isInteger(seconds) && seconds > 0 ? seconds : undefined;
}

async function toHttpError(response: Response): Promise<ApiError> {
  // Un proxy o una caída pueden responder algo que no sea JSON.
  const body: unknown = await response.json().catch(() => null);
  const error = isRecord(body) && isRecord(body.error) ? body.error : {};

  return new ApiError({
    kind: 'http',
    status: response.status,
    code: typeof error.code === 'string' ? error.code : 'UNKNOWN_ERROR',
    message:
      typeof error.message === 'string'
        ? error.message
        : 'No pudimos completar la solicitud.',
    details: Array.isArray(error.details)
      ? error.details.filter(isDetail)
      : [],
    retryAfter: readRetryAfter(response),
  });
}

// T describe la respuesta según el contrato; no la valida en ejecución.
export async function apiRequest<T>(
  path: `/${string}`,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, accessToken, includeCredentials, signal } =
    options;
  const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');

  if (!baseUrl) {
    throw new ApiError({
      kind: 'config',
      code: 'API_URL_MISSING',
      message: 'La aplicación no tiene configurada la dirección de la API.',
    });
  }

  const headers = new Headers();

  if (body) {
    headers.set('Content-Type', 'application/json');
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let response: Response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: includeCredentials ? 'include' : 'omit',
      ...(signal ? { signal } : {}),
    });
  } catch {
    // Incluye servidor apagado, bloqueos de CORS y pedidos cancelados.
    throw networkError();
  }

  if (!response.ok) {
    const error = await toHttpError(response);
    // Cancelado mientras se leía la respuesta: no se sabe qué decía.
    if (signal?.aborted) throw networkError();
    throw error;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    if (signal?.aborted) throw networkError();
    throw new ApiError({
      kind: 'invalid-response',
      code: 'INVALID_RESPONSE',
      status: response.status,
      message: 'El servidor envió una respuesta que no pudimos leer.',
    });
  }
}
