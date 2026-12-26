// Start a project from your own named translation (#670). The database decides what may be copied; this checks its answer.
export type StartTranslation = { edition: number; revision: number; name: string; work: string; project: string; verses: number; shared: number; digest: string };

const whole = (value: unknown, least: number) => Number.isSafeInteger(value) && Number(value) >= least;
const isDigest = (value: unknown) => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
/** Empty when this is off, not Pro, or the answer is not understood. */
export function decodeStartTranslations(value: unknown): StartTranslation[] {
  if (!Array.isArray(value)) return [];
  const rows = value.map(item => {
    if (!item || typeof item !== "object") return null;
    const { edition, revision, name, work, project, verses, shared, digest } = item as Record<string, unknown>;
    return whole(edition, 1) && whole(revision, 1) && whole(verses, 1) && whole(shared, 0) && isDigest(digest) && [name, work, project].every(text => typeof text === "string" && text.trim())
      ? { edition, revision, name, work, project, verses, shared, digest } as StartTranslation : null;
  });
  return rows.includes(null) ? [] : rows as StartTranslation[];
}
/** What was chosen, as it was shown. If any of it has changed since, nothing is created. */
export const startValue = (choice: StartTranslation) => `${choice.edition}:${choice.revision}:${choice.digest}`;
export function parseStartValue(value: unknown): { edition: number; revision: number; digest: string } | null {
  const match = typeof value === "string" ? /^([1-9]\d{0,14}):([1-9]\d{0,14}):([0-9a-f]{32})$/.exec(value) : null;
  return match ? { edition: Number(match[1]), revision: Number(match[2]), digest: match[3] } : null;
}
const verses = (count: number) => `${count.toLocaleString("en")} ${count === 1 ? "verse" : "verses"}`;
export function startSummary(choice: StartTranslation): string {
  return `Copies ${verses(choice.verses)}.${choice.shared ? ` ${verses(choice.shared)} others worked on ${choice.shared === 1 ? "is" : "are"} left out.` : ""}`;
}
