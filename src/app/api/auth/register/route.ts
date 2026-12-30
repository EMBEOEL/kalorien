import { NextResponse } from 'next/server';
import { hashPassword } from '@/lib/auth';
import { getDatabase } from '@/lib/db';
import { errorResponse, readJson } from '@/lib/http';
import { createUser, findStoredUserByEmail, getGoal } from '@/lib/repository';
import {
  createUserSession,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/session';
import { registerSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const parsed = registerSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? 'Ungültige Registrierung.', 400);
  }

  const database = getDatabase();
  if (findStoredUserByEmail(database, parsed.data.email)) {
    return errorResponse('Für diese E-Mail-Adresse existiert bereits ein Konto.', 409);
  }

  try {
    const user = createUser(database, {
      email: parsed.data.email,
      displayName: parsed.data.displayName,
      passwordHash: hashPassword(parsed.data.password),
    });
    const session = createUserSession(user.id);
    const response = NextResponse.json(
      { user, goal: getGoal(database, user.id) },
      { status: 201 },
    );
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    return response;
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      return errorResponse('Für diese E-Mail-Adresse existiert bereits ein Konto.', 409);
    }
    throw error;
  }
}
