import "server-only";
import hebrewLabels from "@/data/interlinear-hebrew-labels.json";
import { compactLexiconGloss } from "./short-lexicon-gloss";

const labels: Readonly<Record<string, string>> = hebrewLabels;
/** A primary short dictionary label per lexical piece. For maqaf compounds,
 * each attested piece gets its own complete label. Never substitute a sense
 * for an unknown lexical ID or a shifted/missing token. */
export function interlinearLabel(lexiconId: string | null, gloss: string | null): string | null {
  if (!gloss) return null;
  if (!lexiconId) return compactLexiconGloss(gloss);
  const ids = lexiconId.split(" · ");
  const segments = gloss.split(" · ");
  if (ids.some(id => !/^[HG]\d+$/u.test(id)) || ids.length !== segments.length) return null;
  const chosen = ids.map((id, i) => id.startsWith("H") ? labels[id] : compactLexiconGloss(segments[i]));
  return chosen.every(Boolean) ? chosen.join(" · ") : null;
}
