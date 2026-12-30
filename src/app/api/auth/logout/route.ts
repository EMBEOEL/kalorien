import { NextResponse } from 'next/server';
import {
  clearUserSession,
  getSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/session';

export async function POST() {
  clearUserSession(await getSessionToken());
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', {
    ...sessionCookieOptions(0),
    expires: new Date(0),
    maxAge: 0,
  });
  return response;
}
