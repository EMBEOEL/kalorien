import { cookies } from 'next/headers';
import { createToken, hashToken } from '@/lib/auth';
import { getDatabase } from '@/lib/db';
import { createSession, deleteSession, getUserBySession } from '@/lib/repository';
import type { User } from '@/lib/types';

export const SESSION_COOKIE = 'kalorien_session';
export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export async function getSessionToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value;
}

export async function getCurrentUser(): Promise<User | null> {
  const token = await getSessionToken();
  if (!token) return null;
  return getUserBySession(getDatabase(), hashToken(token));
}

export function createUserSession(userId: number): { token: string; expiresAt: number } {
  const token = createToken();
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  createSession(getDatabase(), userId, hashToken(token), expiresAt);
  return { token, expiresAt };
}

export function clearUserSession(token: string | undefined): void {
  if (token) deleteSession(getDatabase(), hashToken(token));
}

export function sessionCookieOptions(expiresAt: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  };
}
