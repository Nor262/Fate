import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookie,
  revokeSessionFromRequest,
  verifySameOriginMutation,
} from '../../../../src/lib/auth-server.ts';

export async function POST(req: NextRequest) {
  if (!verifySameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  await revokeSessionFromRequest(req);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
