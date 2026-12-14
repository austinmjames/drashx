import wordCountsJson from "../data/strongs-gloss-words.json";

/**
 * Strong's Hebrew glosses were stored with words run together (`thefirst`,
 * `tocreate`) because whitespace against an inline `<def>` tag was trimmed.
 * This puts those spaces back at read time. A token that is itself a real
 * gloss word (`apart`, `aside`) is left alone, so a reload of `verse_tokens`
 * is still what corrects those few rows. Already-spaced glosses are unchanged.
 */

const WORD_COUNTS = wordCountsJson as Record<string, number>;
const ALLOW_SINGLE = new Set(["a", "i"]);
const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

function inDict(piece: string): boolean {
  if (!(piece in WORD_COUNTS)) return false;
  if (piece.length === 1 && !ALLOW_SINGLE.has(piece)) return false;
  return true;
}

function spacePunctuation(value: string): string {
  return value
    .replace(/([A-Za-z])\((?=[A-Za-z])/g, "$1 (")
    .replace(/\)(?=[A-Za-z])/g, ") ")
    .replace(/([,;:])(?=[A-Za-z])/g, "$1 ")
    .replace(/([!?])(?=[A-Za-z(])/g, "$1 ")
    .replace(/(?<!\.)(?<=[A-Za-z])\.(?=[A-Za-z]{2,})/g, ". ")
    .replace(/(?<!\.)(?<=[A-Za-z])\.(?=[A-Za-z](?![A-Za-z.]))/g, ". ")
    .replace(/([A-Za-z])(?=\d)/g, "$1 ")
    .replace(/\((?=\?)/g, " (");
}

function segmentToken(token: string): string[] {
  const key = token.toLowerCase();
  if (inDict(key)) return [token];
  const length = key.length;
  const unreachable = 1_000_000_000;
  const bestCount = Array<number>(length + 1).fill(unreachable);
  const bestScore = Array<number>(length + 1).fill(0);
  const previous = Array<number>(length + 1).fill(-1);
  bestCount[0] = 0;
  for (let start = 0; start < length; start += 1) {
    if (bestCount[start] === unreachable) continue;
    for (let end = start + 1; end <= length; end += 1) {
      const piece = key.slice(start, end);
      if (!inDict(piece)) continue;
      const count = bestCount[start] + 1;
      const score = bestScore[start] + Math.log(WORD_COUNTS[piece]);
      if (count < bestCount[end] || (count === bestCount[end] && score > bestScore[end] + 1e-9)) {
        bestCount[end] = count;
        bestScore[end] = score;
        previous[end] = start;
      }
    }
  }
  if (bestCount[length] >= unreachable || bestCount[length] <= 1) return [token];
  const parts: string[] = [];
  let cursor = length;
  while (cursor > 0) {
    const start = previous[cursor];
    if (start < 0) return [token];
    parts.push(token.slice(start, cursor));
    cursor = start;
  }
  parts.reverse();
  return parts;
}

export function repairGlossSpacing(gloss: string | null): string | null {
  if (!gloss) return gloss;
  WORD.lastIndex = 0;
  return spacePunctuation(gloss).replace(WORD, (token) => segmentToken(token).join(" "));
}
