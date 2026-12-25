// Start a project from your own named translation (#670). The database decides what may be copied; this checks its answer.
export type StartTranslation = { edition: number; revision: number; name: string; work: string; project: string; verses: number; shared: number };

const whole = (value: unknown, least: number) => Number.isSafeInteger(value) && Number(value) >= least;
/** Empty when this is off, not Pro, or the answer is not understood. */
export function decodeStartTranslations(value: unknown): StartTranslation[] {
  if (!Array.isArray(value)) return [];
  const rows = value.map(item => {
    if (!item || typeof item !== "object") return null;
    const { edition, revision, name, work, project, verses, shared } = item as Record<string, unknown>;
    return whole(edition, 1) && whole(revision, 1) && whole(verses, 1) && whole(shared, 0) && [name, work, project].every(text => typeof text === "string" && text.trim())
      ? { edition, revision, name, work, project, verses, shared } as StartTranslation : null;
  });
  return rows.includes(null) ? [] : rows as StartTranslation[];
}
/** What was chosen, as it was shown. If any of it has changed since, nothing is created. */
export const startValue = (choice: StartTranslation) => `${choice.edition}:${choice.revision}:${choice.verses}`;
export function parseStartValue(value: unknown): { edition: number; revision: number; verses: number } | null {
  const match = typeof value === "string" ? /^([1-9]\d{0,14}):([1-9]\d{0,14}):([1-9]\d{0,5})$/.exec(value) : null;
  return match ? { edition: Number(match[1]), revision: Number(match[2]), verses: Number(match[3]) } : null;
}
const verses = (count: number) => `${count.toLocaleString("en")} ${count === 1 ? "verse" : "verses"}`;
export function startSummary(choice: StartTranslation): string {
  return `Copies ${verses(choice.verses)}.${choice.shared ? ` ${verses(choice.shared)} others worked on ${choice.shared === 1 ? "is" : "are"} left out.` : ""}`;
}
