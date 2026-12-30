export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function shiftDateKey(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function lastDateKeys(count: number, end = todayKey()): string[] {
  return Array.from({ length: count }, (_, index) => shiftDateKey(end, index - count + 1));
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString(
    'de-DE',
    options ?? { weekday: 'long', day: '2-digit', month: 'long' },
  );
}

export function formatShortDate(value: string): string {
  return formatDate(value, { weekday: 'short', day: '2-digit', month: '2-digit' });
}

export function currentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
