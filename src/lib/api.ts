import { getFreshFirebaseToken } from './firebase';

// In-memory bearer token (never stored in localStorage/sessionStorage for security)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Authorization')) {
    const token = memoryToken || (await getFreshFirebaseToken());
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const targetUrl = API_BASE && url.startsWith('/') ? `${API_BASE}${url}` : url;
  const res = await fetch(targetUrl, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      const trimmed = text.trim();
      const isStaticHost404 =
        res.status === 404 &&
        (trimmed.includes('NOT_FOUND') || trimmed.startsWith('<!doctype') || trimmed.startsWith('<html'));
      data = {
        error: isStaticHost404
          ? 'API endpoint unreachable. Verify your Vercel serverless function and DATABASE_URL configuration.'
          : trimmed,
      };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      String(data.error || `Request failed (${res.status})`),
      res.status,
      typeof data.code === 'string' ? data.code : undefined
    );
  }

  return data as T;
}
