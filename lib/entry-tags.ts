/** Private project tags on commentary and articles (#262). */
export const TAG_LIMIT = 20;
export const TAG_LENGTH = 40;

/** One tag as it is stored, or null when nothing is left of it. A comma separates tags, so it is never part of one. */
export function cleanTag(value: string): string | null {
  const tag = value.normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f,]+/g, " ").replace(/\s+/g, " ").trim();
  return [...tag].slice(0, TAG_LENGTH).join("").trim() || null;
}

/** Adds what was typed. The same word in other capitals is the same tag. */
export function withTags(tags: readonly string[], typed: string): string[] {
  const next = [...tags];
  for (const part of typed.split(",")) {
    const tag = cleanTag(part);
    if (tag && next.length < TAG_LIMIT && !next.some(other => other.toLowerCase() === tag.toLowerCase())) next.push(tag);
  }
  return next;
}

export function isTagList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= TAG_LIMIT && value.every(tag => typeof tag === "string" && cleanTag(tag) === tag);
}

/** The editor's form value. Null when the tags were not changed; undefined when it is not a list of tags. */
export function submittedTags(value: FormDataEntryValue | null): string[] | null | undefined {
  if (value === null) return null;
  try {
    const tags: unknown = JSON.parse(String(value).slice(0, 8000));
    return isTagList(tags) ? tags : undefined;
  } catch { return undefined; }
}
