import { NextRequest } from 'next/server';
import { hasAnyInternalAdmin, requireAuthenticatedUser } from '../../../src/lib/auth-server.ts';

export async function GET(req: NextRequest) {
  const [user, hasAdmin] = await Promise.all([
    requireAuthenticatedUser(req),
    hasAnyInternalAdmin().catch(() => true),
  ]);

  if (!user) {
    return Response.json({
      authenticated: false,
      role: 'guest',
      hasAnyAdmin: hasAdmin,
    });
  }

  return Response.json({
    authenticated: true,
    hasAnyAdmin: hasAdmin,
    id: user.id,
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    preferredLang: user.preferredLang,
    readingMode: user.readingMode,
  });
}
