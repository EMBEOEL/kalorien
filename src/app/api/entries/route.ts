import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { errorResponse, readJson } from '@/lib/http';
import { createEntry, listEntries } from '@/lib/repository';
import { getCurrentUser } from '@/lib/session';
import { entrySchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Bitte melde dich an.', 401);
  return NextResponse.json({ entries: listEntries(getDatabase(), user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Bitte melde dich an.', 401);

  const parsed = entrySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? 'Ungültiger Eintrag.', 400);
  }

  const entry = createEntry(getDatabase(), user.id, parsed.data);
  return NextResponse.json({ entry }, { status: 201 });
}
