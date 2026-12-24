// What removing a collaborator's work would do (#279). Counts come from the database; this only checks and words them.
export const CLEANUP_KEYS = ["commentary", "commentary_placeholders", "commentary_skipped", "replies", "translations", "translations_skipped"] as const;
export type CleanupCounts = Record<typeof CLEANUP_KEYS[number], number>;
export type CleanupChoice = { commentary: boolean; replies: boolean; translations: boolean };
export function parseCleanupCounts(value: unknown): CleanupCounts | null {
  const row = value as Record<string, unknown> | null;
  return row && typeof row === "object" && CLEANUP_KEYS.every(key => Number.isSafeInteger(row[key]) && Number(row[key]) >= 0) ? Object.fromEntries(CLEANUP_KEYS.map(key => [key, Number(row[key])])) as CleanupCounts : null;
}
const n = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;
export type CleanupOption = { key: keyof CleanupChoice; label: string; detail: string; available: boolean };
export function cleanupOptions(c: CleanupCounts): CleanupOption[] {
  const verb = (count: number, one: string, many: string) => count === 1 ? one : many;
  return [
    { key: "commentary", label: `Delete ${n(c.commentary, "commentary note")}`, available: c.commentary > 0, detail: [
      c.commentary_placeholders && `${n(c.commentary_placeholders, "note")} with other people’s replies will say “This commentary was removed.”`,
      c.commentary_skipped && `${n(c.commentary_skipped, "note")} edited by someone else ${verb(c.commentary_skipped, "stays", "stay")}.`].filter(Boolean).join(" ") },
    { key: "replies", label: `Delete ${n(c.replies, "reply", "replies")}`, available: c.replies > 0, detail: "" },
    { key: "translations", label: `Undo ${n(c.translations, "translation edit")}`, available: c.translations > 0, detail: [
      c.translations && "Each verse goes back to the last wording by someone else.",
      c.translations_skipped && `${n(c.translations_skipped, "verse")} ${verb(c.translations_skipped, "stays", "stay")} as ${verb(c.translations_skipped, "it is", "they are")}, because the history does not show an earlier wording by someone else.`].filter(Boolean).join(" ") },
  ];
}
/** The exact list shown on the final confirmation. */
export const cleanupSummary = (c: CleanupCounts, choice: CleanupChoice): string[] => cleanupOptions(c).filter(item => item.available && choice[item.key]).map(item => item.label);
