import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { users } from '../../../../src/db/schema.ts';
import { hashPassword } from '../../../../src/lib/password.ts';
import {
  attachSessionCookie,
  createSessionForUser,
  normalizeEmail,
  shouldGrantAdminOnRegister,
  verifySameOriginMutation,
} from '../../../../src/lib/auth-server.ts';

const RegisterSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(1).max(100).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifySameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Email hợp lệ và mật khẩu tối thiểu 8 ký tự là bắt buộc.' },
      { status: 400 },
    );
  }

  const email = normalizeEmail(parsed.data.email);
  const displayName = parsed.data.displayName?.trim() || email.split('@')[0];

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'Email này đã được đăng ký. Vui lòng đăng nhập.' },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const isAdmin = await shouldGrantAdminOnRegister(email);
    const uid = `pg_${crypto.randomUUID()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        passwordHash,
        displayName,
        role: isAdmin ? 'admin' : 'user',
        preferredLang: 'vi',
        readingMode: 'psychology',
      })
      .returning();

    const rawToken = await createSessionForUser(created.id);
    const res = NextResponse.json(
      {
        user: {
          id: created.id,
          uid: created.uid,
          email: created.email,
          displayName: created.displayName,
          role: created.role === 'admin' ? 'admin' : 'user',
          preferredLang: created.preferredLang === 'en' ? 'en' : 'vi',
          readingMode: created.readingMode === 'academic' ? 'academic' : 'psychology',
        },
      },
      { status: 201 },
    );
    attachSessionCookie(res, rawToken, req);
    return res;
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Không thể tạo tài khoản lúc này.' }, { status: 500 });
  }
}
