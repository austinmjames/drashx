import type { CommentaryNode } from "@/lib/commentary-document";

export type TrackChange = { kind: "equal" | "insert" | "delete"; text: string };

/** Plain text used only to show a suggestion. The stored document stays unchanged. */
export function commentaryPlainText(node: CommentaryNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "articleReference") return typeof node.attrs?.label === "string" ? node.attrs.label : "";
  const inner = (node.content ?? []).map(commentaryPlainText).join("");
  if (node.type === "paragraph" || node.type === "listItem") return `${inner}\n`;
  return inner;
}

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((part) => part.segment);
  }
  return [...text];
}

/**
 * Grapheme diff for a suggestion. Hebrew marks stay inside their letter.
 * Returns null when either side is too long for an inline comparison.
 */
export function trackChangeParts(before: string, after: string): TrackChange[] | null {
  const left = graphemes(before);
  const right = graphemes(after);
  if (left.length > 2500 || right.length > 2500) return null;
  const rows = left.length + 1;
  const cols = right.length + 1;
  const table = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const parts: TrackChange[] = [];
  const push = (kind: TrackChange["kind"], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else parts.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      push("equal", left[i]);
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      push("delete", left[i]);
      i += 1;
    } else {
      push("insert", right[j]);
      j += 1;
    }
  }
  while (i < left.length) {
    push("delete", left[i]);
    i += 1;
  }
  while (j < right.length) {
    push("insert", right[j]);
    j += 1;
  }
  return parts;
}

export function canSuggestCommentary(access: { allows(permission: "add_commentary" | "add_replies"): boolean }): boolean {
  return access.allows("add_commentary") || access.allows("add_replies");
}
