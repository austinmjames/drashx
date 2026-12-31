const RTL = /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}]/gu;
const LETTERS = /\p{L}/gu;

/**
 * Which side a paragraph of writing starts on: the script most of its letters use.
 * The first letter alone is not enough. An English note often opens with the Hebrew word it explains.
 * On a tie the first letter decides. Vowel points and chant marks are not letters, so pointed text weighs the same as plain text.
 */
export function proseDirection(text: string): "ltr" | "rtl" {
  const letters = text.normalize("NFD").match(LETTERS)?.join("") ?? "";
  const rtl = letters.match(RTL)?.length ?? 0, other = letters.length - rtl;
  return rtl > other || (rtl > 0 && rtl === other && letters.search(RTL) === 0) ? "rtl" : "ltr";
}

type Prose = { text?: string; content?: readonly Prose[] };
const proseText = (node: Prose): string => node.text ?? (node.content ?? []).map(proseText).join(" ");
/** The same, for a paragraph, heading or list in a saved document. */
export const nodeDirection = (node: Prose) => proseDirection(proseText(node));

/** The order of a table's columns: from the right only when every cell with words in it reads that way. */
export function tableDirection(cells: readonly string[]): "ltr" | "rtl" {
  const worded = cells.filter(cell => /\p{L}/u.test(cell));
  return worded.length > 0 && worded.every(cell => proseDirection(cell) === "rtl") ? "rtl" : "ltr";
}
/** The same, for a table in a saved document. */
export const nodeTableDirection = (table: Prose) => tableDirection((table.content ?? []).flatMap(row => (row.content ?? []).map(proseText)));
