import type { JSONContent } from "@tiptap/core";

export const footnoteNode = "footnoteReference";
export const footnoteLimit = 100;
export const footnoteBodyLimit = 12_000;

export function readFootnoteBody(value: unknown): string | null {
  return typeof value === "string" && value.length <= footnoteBodyLimit ? value.trim() || null : null;
}

// Stored articles do not need editor identities; seed one per occurrence on load.
export function numberedArticleEditorDocument(node: JSONContent): JSONContent {
  let number = 0;
  const visit = (input: JSONContent): JSONContent => input.type === footnoteNode
    ? { type: footnoteNode, attrs: { number: ++number, key: `saved-${number}`, body: readFootnoteBody(input.attrs?.body) ?? "" } }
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
