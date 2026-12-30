import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { errorResponse } from '@/lib/http';
import { getGoal } from '@/lib/repository';
import { getCurrentUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Nicht angemeldet.', 401);
  return NextResponse.json({ user, goal: getGoal(getDatabase(), user.id) });
}
