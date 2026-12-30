import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { adminAuth } from './firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AuthenticatedAppUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  preferredLang: 'vi' | 'en';
  readingMode: 'psychology' | 'academic';
}

const DEFAULT_ADMIN_EMAIL = 'noir.phuc@gmail.com';

function isAdminEmail(email: string): boolean {
  const configured = (process.env['ADMIN_EMAIL'] || '').trim().toLowerCase();
  const normalized = email.trim().toLowerCase();
  return normalized === DEFAULT_ADMIN_EMAIL || (configured.length > 0 && normalized === configured);
}

export async function requireAuthenticatedUser(
  req: NextRequest,
): Promise<AuthenticatedAppUser | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const uid = decoded.uid;
    const email = decoded.email || `${uid}@users.minhkinh.local`;
    const displayName = decoded.name || null;
    const desiredRole: 'user' | 'admin' = isAdminEmail(email) ? 'admin' : 'user';

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const row = existing[0];
      const finalRole: 'user' | 'admin' =
        row.role === 'admin' || desiredRole === 'admin' ? 'admin' : 'user';
      if (row.role !== finalRole) {
        await db.update(users).set({ role: finalRole, updatedAt: new Date() }).where(eq(users.id, row.id));
      }
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        displayName: row.displayName,
        role: finalRole,
        preferredLang: row.preferredLang === 'en' ? 'en' : 'vi',
        readingMode: row.readingMode === 'academic' ? 'academic' : 'psychology',
      };
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        role: desiredRole,
        preferredLang: 'vi',
        readingMode: 'psychology',
      })
      .returning();

    const created = inserted[0];
    return {
      id: created.id,
      uid: created.uid,
      email: created.email,
      displayName: created.displayName,
      role: created.role === 'admin' ? 'admin' : 'user',
      preferredLang: created.preferredLang === 'en' ? 'en' : 'vi',
      readingMode: created.readingMode === 'academic' ? 'academic' : 'psychology',
    };
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    return null;
  }
}
