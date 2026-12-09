export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || '/api/v1';

export const ASSET_BASE_URL = API_BASE_URL.replace(/\/api\/v1$/, '');

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ path: string; message: string }>;
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'RECLAIM');

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  const contentType = response.headers.get('content-type') || '';
  const payload: ApiEnvelope<T> = contentType.includes('application/json')
    ? await response.json()
    : { success: response.ok };

  if (!response.ok || !payload.success) {
    throw new ApiClientError(
      payload.error?.message || `Request failed with status ${response.status}`,
      response.status,
      payload.error?.code || 'REQUEST_FAILED',
      payload.error?.details
    );
  }

  return payload.data as T;
}

export function resolvePublicAssetUrl(relativeOrAbsolute?: string): string | undefined {
  if (!relativeOrAbsolute) return undefined;
  if (/^https?:\/\//i.test(relativeOrAbsolute)) return relativeOrAbsolute;
  return `${ASSET_BASE_URL}${relativeOrAbsolute}`;
}
