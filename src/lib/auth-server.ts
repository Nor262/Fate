import { NextRequest, NextResponse } from 'next/server';
import { and, eq, gt, isNotNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { sessions, users } from '../db/schema.ts';
import { generateSessionToken, hashSessionToken } from './password.ts';

export const SESSION_COOKIE_NAME = 'minhkinh_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AuthenticatedAppUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  preferredLang: 'vi' | 'en';
  readingMode: 'psychology' | 'academic';
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isConfiguredAdminEmail(email: string): boolean {
  const configured = (process.env['ADMIN_EMAIL'] || '').trim().toLowerCase();
  if (!configured) return false;
  return normalizeEmail(email) === configured;
}

export async function hasAnyInternalAdmin(): Promise<boolean> {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, 'admin'), isNotNull(users.passwordHash)))
    .limit(1);
  return existing.length > 0;
}

export async function shouldGrantAdminOnRegister(email: string): Promise<boolean> {
  if (isConfiguredAdminEmail(email)) return true;
  return !(await hasAnyInternalAdmin());
}

export function verifySameOriginMutation(req: NextRequest): boolean {
  if (req.headers.get('x-requested-with') === 'XMLHttpRequest') {
    return true;
  }

  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }

  const appUrl = process.env['APP_URL'];
  if (origin && appUrl) {
    try {
      if (new URL(origin).origin === new URL(appUrl).origin) return true;
    } catch {
      return false;
    }
  }

  return false;
}

function isHttpsRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.nextUrl.protocol === 'https:';
}

export function attachSessionCookie(res: NextResponse, rawToken: string, req: NextRequest): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.headers.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: NextResponse, req: NextRequest): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.headers.append('Set-Cookie', parts.join('; '));
}

export async function createSessionForUser(userId: number): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return rawToken;
}

export async function revokeSessionFromRequest(req: NextRequest): Promise<void> {
  const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return;
  try {
    const tokenHash = hashSessionToken(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  } catch (err) {
    console.error('Failed to revoke session:', err);
  }
}

export async function requireAuthenticatedUser(
  req: NextRequest,
): Promise<AuthenticatedAppUser | null> {
  const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  try {
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        preferredLang: users.preferredLang,
        readingMode: users.readingMode,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      displayName: row.displayName,
      role: row.role === 'admin' ? 'admin' : 'user',
      preferredLang: row.preferredLang === 'en' ? 'en' : 'vi',
      readingMode: row.readingMode === 'academic' ? 'academic' : 'psychology',
    };
  } catch (err) {
    console.error('PostgreSQL session lookup failed:', err);
    return null;
  }
}
