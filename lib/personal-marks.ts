export type VerseMarkKind = "bookmark" | "highlight";

export function isVerseMarkKind(value: unknown): value is VerseMarkKind {
  return value === "bookmark" || value === "highlight";
}

export function verseMarkLabel(kind: VerseMarkKind, active: boolean): string {
  if (kind === "bookmark") return active ? "Remove bookmark" : "Bookmark verse";
  return active ? "Remove highlight" : "Highlight verse";
}
