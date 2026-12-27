/** Normalize the syntax of a single Strong's identifier. The six-digit
 * bound matches the reader's existing reference lookup contract. Do not
 * infer that a syntactically valid number is present in a real lexicon:
 * actual membership is checked by lookupStrongGloss.
 */
export function normalizeStrongId(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 64) return null;
  const match = /^([HG])[ \t]*0*([1-9][0-9]{0,5})$/i.exec(value.trim());
  return match ? match[1].toUpperCase() + match[2] : null;
}

export function lookupStrongGloss(
  lexicon: ReadonlyMap<string, { gloss: string | null }>,
  value: unknown,
): string | null {
  const key = normalizeStrongId(value);
  if (!key) return null;
  const gloss = lexicon.get(key)?.gloss;
  return typeof gloss === "string" && gloss.trim() ? gloss : null;
}

export function strongConcordanceHref(value:unknown):string|null{
  const id=normalizeStrongId(value);
  return id?"/search/concordance?id="+encodeURIComponent(id):null;
}
export function strongIdsForLanguage(value:unknown,language:"he"|"grc"):string[]{
  if(typeof value!=="string"||value.length>512)return [];
  const prefix=language==="he"?"H":"G";
  return [...new Set(value.split(" · ").map(normalizeStrongId).filter((item):item is string=>Boolean(item?.startsWith(prefix))))];
}
