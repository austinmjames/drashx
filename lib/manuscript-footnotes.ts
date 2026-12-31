import type { JSONContent } from "@tiptap/core";

export const footnoteNode = "footnoteReference";
export const footnoteLimit = 100;
export const footnoteBodyLimit = 12_000;

export type UnlinkedFootnote = {sort_order: number; body: string};

// A delayed confirmation must not delete an edited or replaced row.
export function removeConfirmedUnlinkedFootnote(rows: UnlinkedFootnote[], expected: UnlinkedFootnote): UnlinkedFootnote[] | null {
  const matches = rows.filter(row => row.sort_order === expected.sort_order);
  if (matches.length !== 1 || matches[0].body !== expected.body) return null;
  return rows.filter(row => row.sort_order !== expected.sort_order);
}

export function readFootnoteBody(value: unknown): string | null {
  return typeof value === "string" && value.length <= footnoteBodyLimit ? value.trim() || null : null;
}

// Stored articles do not need editor identities; seed one per occurrence on load.
export function numberedArticleEditorDocument(node: JSONContent): JSONContent {
  let number = 0;
  const visit = (input: JSONContent): JSONContent => input.type === footnoteNode
    ? { type: footnoteNode, attrs: { number: ++number, key: `saved-${number}`, body: readFootnoteBody(input.attrs?.body) ?? "" } }
    : input.type === "tableCell" || input.type === "tableHeader"
      // Even a malformed legacy/direct-write document must open as unit cells.
      ? {type: input.type, content: input.content?.length ? input.content.map(visit) : [{type:"paragraph"}]}
      : { ...input, ...(input.content ? { content: input.content.map(visit) } : {}) };
  return visit(node);
}

// Commentary keeps its existing storage format. Build the rows from the same
// ordered walk that generates its markers so nothing can drift out of sync.
export function packCommentaryFootnotes(
  doc: JSONContent,
  unlinked: { body: string }[] = [],
) {
  const notes: { sort_order: number; body: string }[] = [];
  const add = (body: unknown) => {
    const text = readFootnoteBody(body);
    if (!text || notes.length >= footnoteLimit) throw new Error("Invalid footnote");
    const number = notes.length + 1;
    notes.push({ sort_order: number, body: text });
    return number;
  };
  const visit = (n: JSONContent): JSONContent => n.type === footnoteNode
    ? { type: footnoteNode, attrs: { number: add(n.attrs?.body) } }
    : { ...n, ...(n.content ? { content: n.content.map(visit) } : {}) };
  const document = visit(doc);
  unlinked.forEach(row => add(row.body));
  return { document, notes };
}
