export const dailyVersePath = "/browse/verse-of-the-day";
export const dailyVerseEpoch = "2026-12-22";
export const utcDayMs = 86_400_000;

export function utcVerseDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dailyVerseDay(date: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const start = Date.parse(dailyVerseEpoch + "T00:00:00Z");
  const parsed = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(parsed) || utcVerseDate(new Date(parsed)) !== date || parsed < start || parsed > now.getTime()) return null;
  return (parsed - start) / utcDayMs;
}
