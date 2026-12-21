export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export const STAFF_TOKEN_STORAGE_KEY = 'qa_staff_token';

export function getStaffToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STAFF_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStaffToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(STAFF_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(STAFF_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  issues?: unknown;

  constructor(status: number, code: string, message: string, issues?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const staffToken = getStaffToken();
  if (staffToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${staffToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data?.error === 'string' ? data.error : 'REQUEST_FAILED',
      typeof data?.message === 'string'
        ? data.message
        : `Request failed with status ${res.status}`,
      data?.issues,
    );
  }

  return data as T;
}
