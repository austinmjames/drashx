/** Words as the reader shows them: whitespace-separated, punctuation still attached. */
export function renderedWords(original: string): string[] {
  const trimmed = original.trim();
  if (!trimmed) return [];
  return trimmed.split(/\s+/);
}
