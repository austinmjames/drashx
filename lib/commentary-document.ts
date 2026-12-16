import type { ArticleReference } from "./article-reference";
type Mark = { type: "bold" | "italic" | "underline" };
export type CommentaryNode = { type: string; text?: string; attrs?: ArticleReference; marks?: Mark[]; content?: CommentaryNode[] };

export function commentaryDocument(body: string): CommentaryNode {
  const content: CommentaryNode[] = [];
  function paragraph(line: string): CommentaryNode {
    const inline: CommentaryNode[] = [];
    const marks: Record<string, Mark["type"]> = { "**": "bold", "*": "italic", "__": "underline" };
    let cursor = 0;
    for (const match of line.matchAll(/(\*\*|__|\*)(.+?)\1/g)) {
      if (match.index > cursor) inline.push({ type: "text", text: line.slice(cursor, match.index) });
      inline.push({ type: "text", text: match[2], marks: [{ type: marks[match[1]] }] });
      cursor = match.index + match[0].length;
    }
    if (cursor < line.length) inline.push({ type: "text", text: line.slice(cursor) });
    return { type: "paragraph", ...(inline.length ? { content: inline } : {}) };
  }
  for (const line of body.split(/\r?\n/)) {
    if (line.startsWith("- ")) {
      let list = content.at(-1);
      if (list?.type !== "bulletList") {
        list = { type: "bulletList", content: [] };
        content.push(list);
      }
      list.content!.push({ type: "listItem", content: [paragraph(line.slice(2))] });
    } else content.push(paragraph(line));
  }
  return { type: "doc", content };
}
