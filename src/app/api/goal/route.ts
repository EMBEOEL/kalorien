import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { errorResponse, readJson } from '@/lib/http';
import { getGoal, setGoal } from '@/lib/repository';
import { getCurrentUser } from '@/lib/session';
import { goalSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Bitte melde dich an.', 401);
  const goal = getGoal(getDatabase(), user.id);
  if (!goal) return errorResponse('Tagesziel nicht gefunden.', 404);
  return NextResponse.json({ goal });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Bitte melde dich an.', 401);

  const parsed = goalSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? 'Ungültiges Tagesziel.', 400);
  }

  return NextResponse.json({ goal: setGoal(getDatabase(), user.id, parsed.data.dailyCalories) });
}
