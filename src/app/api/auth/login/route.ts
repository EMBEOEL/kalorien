import { NextResponse } from 'next/server';
import { verifyPassword } from '@/lib/auth';
import { getDatabase } from '@/lib/db';
import { errorResponse, readJson } from '@/lib/http';
import { findStoredUserByEmail, getGoal } from '@/lib/repository';
import {
  createUserSession,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/session';
import { loginSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? 'Ungültige Anmeldedaten.', 400);
  }

  const database = getDatabase();
  const storedUser = findStoredUserByEmail(database, parsed.data.email);
  if (!storedUser || !verifyPassword(parsed.data.password, storedUser.passwordHash)) {
    return errorResponse('E-Mail-Adresse oder Passwort ist falsch.', 401);
  }

  const user = {
    id: storedUser.id,
    email: storedUser.email,
    displayName: storedUser.displayName,
    createdAt: storedUser.createdAt,
  };
  const session = createUserSession(user.id);
  const response = NextResponse.json({ user, goal: getGoal(database, user.id) });
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
