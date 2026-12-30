import type { Entry, Goal, User } from '@/lib/types';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new ApiError(data.error ?? 'Die Anfrage ist fehlgeschlagen.', response.status);
  }
  return data as T;
}

export type AuthResponse = { user: User; goal: Goal };
export type EntriesResponse = { entries: Entry[] };
export type EntryResponse = { entry: Entry };
export type GoalResponse = { goal: Goal };
