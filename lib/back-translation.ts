/** A back-translation is translator-written review text, never a generated rendering. */
export function normalizeBackTranslation(value: string): string | null {
  const body = value.replace(/\s+/g, " ").trim();
  if (!body || body.length > 8000) return null;
  return body;
}

export function backTranslationStatus(input: {
  original: string;
  translation: string;
  backTranslation: string | null;
}): "missing-translation" | "missing-back-translation" | "ready" {
  if (!input.translation.trim()) return "missing-translation";
  if (!input.backTranslation?.trim()) return "missing-back-translation";
  if (!input.original.trim()) return "missing-translation";
  return "ready";
}
