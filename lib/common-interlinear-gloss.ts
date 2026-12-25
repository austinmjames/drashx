// Server-only dictionary lookup. The full lexicon entry remains unchanged.
// Source: STEP Bible/Tyndale House (CC BY 4.0), see docs/ATTRIBUTION.md.
import glosses from "./interlinear-common-glosses.json";

const entries: Readonly<Record<string, string>> = glosses;

export function commonInterlinearGloss(id: string | null): string | null {
  if (!id) return null;
  const ids = id.split(" · ").map(part => part.trim());
  if (!ids.length || ids.length > 8) return null;
  const candidates = ids.map(part => {
    const match = /^([HG])0*([1-9][0-9]{0,4})$/.exec(part);
    return match ? entries[match[1] + Number(match[2])] ?? null : null;
  });
  const [first] = candidates;
  // Multiple distinct lexemes can share one visual Hebrew word (maqaf).
  // Don't assign an unrelated single gloss to the entire joined surface.
  return first && candidates.every(gloss => gloss === first) ? first : null;
}
