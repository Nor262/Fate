import { NextRequest } from 'next/server';
import { requireAuthenticatedUser } from '../../../src/lib/auth-server.ts';

export async function GET(req: NextRequest) {
  const user = await requireAuthenticatedUser(req);
  if (!user) {
    return Response.json({ authenticated: false, role: 'guest' });
  }
  return Response.json({
    authenticated: true,
    id: user.id,
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    preferredLang: user.preferredLang,
    readingMode: user.readingMode,
  });
}
