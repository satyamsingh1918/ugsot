// Single config constant for your UgSOT backend API — change this when deployed
// (or override at runtime via window.UGSOT_API_BASE).
export const API_BASE: string =
  (typeof window !== 'undefined' && (window as any).UGSOT_API_BASE) ||
  'http://localhost:4000';

export const TOKEN_STORAGE_KEY = 'ugsot_token';

type Listener = () => void;

let backendOffline = false;
const offlineListeners = new Set<Listener>();
const unauthorizedListeners = new Set<Listener>();

function notify(set: Set<Listener>) {
  set.forEach((fn) => fn());
}

export function isBackendOffline(): boolean {
  return backendOffline;
}

export function setBackendOffline(value: boolean): void {
  if (backendOffline !== value) {
    backendOffline = value;
    notify(offlineListeners);
  }
}

export function subscribeOffline(fn: Listener): () => void {
  offlineListeners.add(fn);
  return () => {
    offlineListeners.delete(fn);
  };
}

export function subscribeUnauthorized(fn: Listener): () => void {
  unauthorizedListeners.add(fn);
  return () => {
    unauthorizedListeners.delete(fn);
  };
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function campusToId(campus?: string | number | null): number {
  if (campus === 2 || campus === '2' || campus === 'pune') return 2;
  return 1;
}

export function idToCampus(campus?: string | number | null): 'tumkur' | 'pune' {
  if (campus === 2 || campus === '2' || campus === 'pune') return 'pune';
  return 'tumkur';
}

export function campusQuery(campus?: string | number | null): string {
  if (campus === 'all' || campus === '' || campus == null) return '';
  return `campus_id=${campusToId(campus)}`;
}

export function unwrapList<T = any>(payload: any, keys: string[] = []): T[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(payload[k])) return payload[k];
  }
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.results)) return payload.results;
  return [];
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    setBackendOffline(true);
    const err = new Error('Backend offline — run node server.js') as Error & {
      offline?: boolean;
      status?: number;
    };
    err.offline = true;
    throw err;
  }

  setBackendOffline(false);

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    // Only auto-logout when not explicitly calling login/register
    if (!path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/register')) {
      setAuthToken(null);
      notify(unauthorizedListeners);
    }
    const err = new Error(data?.message || data?.error || 'Session expired. Please sign in again.') as Error & {
      status?: number;
    };
    err.status = 401;
    throw err;
  }

  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = data?.error;
    throw err;
  }

  return data as T;
}

// Generic CRUD helper for /api/<resource>
export function resourceApi(resource: string) {
  return {
    list: <T = any>(query = '') =>
      api<T[]>(`/api/${resource}${query ? `?${query.replace(/^\?/, '')}` : ''}`),
    get: <T = any>(id: string | number) => api<T>(`/api/${resource}/${id}`),
    create: <T = any>(body: Record<string, any>) =>
      api<T>(`/api/${resource}`, { method: 'POST', body: JSON.stringify(body) }),
    update: <T = any>(id: string | number, body: Record<string, any>) =>
      api<T>(`/api/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id: string | number) =>
      api(`/api/${resource}/${id}`, { method: 'DELETE' }),
  };
}
