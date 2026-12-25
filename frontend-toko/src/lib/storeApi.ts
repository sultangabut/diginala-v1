const API_NAMESPACE = '/api/v1/store';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ?? '';
const storeBaseUrl = `${configuredBaseUrl}${API_NAMESPACE}`;

export function getOrderItemDownloadUrl(orderNumber: string, productId: number): string {
  return `${storeBaseUrl}/orders/${encodeURIComponent(orderNumber)}/items/${encodeURIComponent(String(productId))}/download`;
}

let csrfToken: string | null = null;

export class StoreApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = 'StoreApiError';
    this.status = status;
    this.payload = payload;
  }
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object' && 'error' in payload) {
    const message = (payload as { error?: unknown }).error;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${storeBaseUrl}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) csrfToken = null;
    throw new StoreApiError(
      getErrorMessage(payload, `Permintaan gagal (${response.status}).`),
      response.status,
      payload,
    );
  }
  return payload as T;
}

export async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const result = await request<{ csrfToken: string }>('/auth/csrf');
  if (!result?.csrfToken) throw new Error('Token keamanan tidak tersedia.');
  csrfToken = result.csrfToken;
  return csrfToken;
}

export async function storeApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers = new Headers(init.headers);
  if (isMutating) {
    headers.set('X-CSRF-Token', await getCsrfToken());
  }
  try {
    const result = await request<T>(path, { ...init, headers });
    if (method === 'POST' && path === '/auth/logout') csrfToken = null;
    return result;
  } catch (error) {
    if (
      isMutating &&
      error instanceof StoreApiError &&
      error.status === 403 &&
      /csrf|token keamanan/i.test(error.message)
    ) {
      csrfToken = null;
      const retryHeaders = new Headers(init.headers);
      retryHeaders.set('X-CSRF-Token', await getCsrfToken());
      const result = await request<T>(path, { ...init, headers: retryHeaders });
      if (method === 'POST' && path === '/auth/logout') csrfToken = null;
      return result;
    }
    throw error;
  }
}

export function getStoreAssetUrl(assetUrl: string | null | undefined): string | undefined {
  if (!assetUrl) return undefined;
  if (/^(https?:)?\/\//i.test(assetUrl) || assetUrl.startsWith('data:')) return assetUrl;
  const origin = configuredBaseUrl
    ? new URL(configuredBaseUrl, window.location.origin).origin
    : window.location.origin;
  return new URL(assetUrl, origin).toString();
}

export function getApiErrorPayload(error: unknown): Record<string, unknown> | null {
  if (!(error instanceof StoreApiError) || !error.payload || typeof error.payload !== 'object') {
    return null;
  }
  return error.payload as Record<string, unknown>;
}
