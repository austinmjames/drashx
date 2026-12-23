import { dailyVerseSequence } from "@/data/daily-verse-refs";
import { verseSeo } from "@/lib/public-seo";

import { dailyVerseDay, dailyVersePath } from "./daily-verse-date";
export { dailyVersePath, dailyVerseEpoch, utcVerseDate } from "./daily-verse-date";

/** Fixed v1 time series, unaffected by access, timezone, request or project. */
export function dailyVerseReference(date: string, now = new Date()) {
  const day = dailyVerseDay(date, now);
  return day === null ? null : dailyVerseSequence[day % dailyVerseSequence.length];
}

/** Committed, attributed public source only. No database/project/user lookup. */
export function dailyVerse(date: string, now = new Date()) {
  const ref = dailyVerseReference(date, now);
  if (!ref) return null;
  const info = verseSeo(ref[0], String(ref[1]), String(ref[2]));
  if (!info || info.verse.omittedInBase || !info.verse.original.trim() || !info.verse.translation.trim()) return null;
  return {
    ...info,
    date,
    datedPath: `${dailyVersePath}/${date}`,
    displayDate: new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")),
  };
}
