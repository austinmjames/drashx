export type CommentaryPlacement = { previous: number | null; next: number | null };

export function commentaryGaps(ids: readonly number[]): CommentaryPlacement[] {
  return Array.from({ length: ids.length + 1 }, (_, index) => ({
    previous: ids[index - 1] ?? null,
    next: ids[index] ?? null,
  }));
}

export function placementKey({ previous, next }: CommentaryPlacement) {
  return `${previous ?? "start"}-${next ?? "end"}`;
}

export function placementLabel(index: number, size: number): string {
  if (!size) return "Add commentary";
  if (index === 0) return "Add commentary before the first note";
  if (index === size) return "Add commentary after the last note";
  return `Add commentary between notes ${index} and ${index + 1}`;
}

export function parseCommentaryPlacement(form: FormData): CommentaryPlacement | null {
  const parse = (key: string) => {
    const value = form.get(key);
    if (value === "") return null;
    if (typeof value !== "string" || !/^[1-9]\d{0,15}$/.test(value)) return undefined;
    const id = Number(value);
    return Number.isSafeInteger(id) ? id : undefined;
  };
  const previous = parse("previous"), next = parse("next");
  if (previous === undefined || next === undefined || (previous !== null && previous === next)) return null;
  return { previous, next };
}
