import { dailyVerseSequence } from "@/data/daily-verse-refs";
import { verseSeo } from "@/lib/public-seo";
import { findCatalogBook } from "@/lib/scripture";
import { dailyVerseDay, dailyVersePath } from "./daily-verse-date";
export { dailyVersePath, dailyVerseEpoch, utcVerseDate } from "./daily-verse-date";

export type DailyVerseReligion = "Judaism" | "Christianity";
/** Explicit profile choices only. No inference and no generic text fallback. */
export function dailyVerseReligion(value:unknown):DailyVerseReligion|null {
  return value === "Judaism" || value === "Christianity" ? value : null;
}
/** Keep the checked-in references in order; use a separate deterministic
 * subset for Judaism. Only verified committed Tanakh/NT books are eligible. */
export function dailyVerseReferences(religion:unknown) {
  const selected=dailyVerseReligion(religion);if(!selected)return [];
  return dailyVerseSequence.filter(ref=>{
    const work=findCatalogBook(ref[0])?.work;
    return work==="tanakh"||(selected==="Christianity"&&work==="nt");
  });
}
export function dailyVerseReference(date: string, religion: unknown, now = new Date()) {
  const day = dailyVerseDay(date, now),selected=dailyVerseReligion(religion);
  if(day===null||!selected)return null;
  const refs=dailyVerseReferences(selected);
  return refs.length?refs[day % refs.length]:null;
}

/** Committed, attributed public source only; religion is the caller's explicit
 * private preference, never a URL part or a generic cross-religion fallback. */
export function dailyVerse(date: string, religion:unknown, now = new Date()) {
  const ref = dailyVerseReference(date,religion,now);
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
