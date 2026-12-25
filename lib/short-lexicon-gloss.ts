/** Select a complete short dictionary sense, rather than chopping a definition.
 * Dodson's brief gloss may contain several comma/semicolon-delimited senses.
 * Missing or longer senses remain unavailable rather than invented. */
export function compactLexiconGloss(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const sense = raw.replace(/\s+/gu, " ").trim().split(/[;,]/u, 1)[0]?.trim().replace(/\.$/u, "");
  if (!sense || /^(?:properly|literally|figuratively|specifically|absolutely|qualified|by implication)$/iu.test(sense) || [...sense].length > 38 || sense.split(/\s+/u).length > 7 ||
      /[\[\]…×+]|\.\.\./u.test(sense) || !/[\p{L}\p{N}]/u.test(sense)) return null;
  // Do not show a parenthetical fragment cut at a separator.
  if ([...sense].filter(c => c === "(").length !== [...sense].filter(c => c === ")").length) return null;
  return sense;
}
