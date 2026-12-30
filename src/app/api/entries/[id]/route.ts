import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { errorResponse, readJson } from '@/lib/http';
import { deleteEntry, updateEntry } from '@/lib/repository';
import { getCurrentUser } from '@/lib/session';
import { entrySchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

function parseEntryId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Bitte melde dich an.', 401);

  const entryId = parseEntryId((await context.params).id);
  if (!entryId) return errorResponse('Ungültige Eintrags-ID.', 400);

  const parsed = entrySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? 'Ungültiger Eintrag.', 400);
  }

  const entry = updateEntry(getDatabase(), entryId, user.id, parsed.data);
  if (!entry) return errorResponse('Eintrag nicht gefunden.', 404);
  return NextResponse.json({ entry });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return errorResponse('Bitte melde dich an.', 401);

  const entryId = parseEntryId((await context.params).id);
  if (!entryId) return errorResponse('Ungültige Eintrags-ID.', 400);
  if (!deleteEntry(getDatabase(), entryId, user.id)) {
    return errorResponse('Eintrag nicht gefunden.', 404);
  }
  return NextResponse.json({ ok: true });
}
