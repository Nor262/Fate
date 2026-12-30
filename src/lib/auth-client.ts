'use client';

export interface SessionUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  preferredLang: 'vi' | 'en';
  readingMode: 'psychology' | 'academic';
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body && !headers.has('Content-Type') && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}

export async function fetchCurrentSession(): Promise<SessionUser | null> {
  const res = await authFetch('/api/me');
  if (!res.ok) return null;
  const data = (await res.json()) as {
    authenticated?: boolean;
    id?: number;
    uid?: string;
    email?: string;
    displayName?: string | null;
    role?: 'user' | 'admin';
    preferredLang?: 'vi' | 'en';
    readingMode?: 'psychology' | 'academic';
  };
  if (!data.authenticated || !data.id || !data.email || !data.uid) {
    return null;
  }
  return {
    id: data.id,
    uid: data.uid,
    email: data.email,
    displayName: data.displayName ?? null,
    role: data.role === 'admin' ? 'admin' : 'user',
    preferredLang: data.preferredLang === 'en' ? 'en' : 'vi',
    readingMode: data.readingMode === 'academic' ? 'academic' : 'psychology',
  };
}

export async function loginWithEmail(payload: {
  email: string;
  password: string;
}): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  const res = await authFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { user?: SessionUser; error?: string };
  if (!res.ok || !data.user) {
    return { ok: false, error: data.error || 'Đăng nhập thất bại.' };
  }
  return { ok: true, user: data.user };
}

export async function registerWithEmail(payload: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  const res = await authFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { user?: SessionUser; error?: string };
  if (!res.ok || !data.user) {
    return { ok: false, error: data.error || 'Đăng ký thất bại.' };
  }
  return { ok: true, user: data.user };
}

export async function logoutSession(): Promise<void> {
  await authFetch('/api/auth/logout', { method: 'POST' });
}
