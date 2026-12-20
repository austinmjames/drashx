import type { JSONContent } from "@tiptap/core";
import { packCommentaryFootnotes } from "./manuscript-footnotes";
import { unpackStudioEditorDocument, type StudioFootnote } from "./studio-document";

export const translationBodyLimit = 20_000;

// Keep the translation textual at rest. Paragraphs encode actual newlines;
// note nodes are only an editing representation of the existing markers.
export function openTranslationFootnotes(body: string, notes: StudioFootnote[]) {
  return unpackStudioEditorDocument({
    type: "doc",
    content: body.split(/\r\n?|\n/).map(text => ({
      type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}),
    })),
  }, notes);
}

export function packTranslationFootnotes(doc: JSONContent, unlinked: StudioFootnote[]) {
  const packed = packCommentaryFootnotes(doc, unlinked);
  const lines: string[] = [];
  for (const paragraph of packed.document.content ?? []) {
    let line = "";
    for (const token of paragraph.content ?? []) {
      if (token.type === "text") line += token.text ?? "";
      else if (token.type === "footnoteReference") line += `{{fn:${token.attrs?.number}}}`;
      else if (token.type === "hardBreak") line += "\n";
      else throw new Error("Unexpected translation format");
    }
    lines.push(line);
  }
  return { body: lines.join("\n"), notes: packed.notes };
}
