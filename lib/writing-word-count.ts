type TextNode = { type?: string; text?: string; attrs?: unknown; content?: TextNode[] };

const words = new Intl.Segmenter(undefined,{granularity:"word"});

/** Count prose in editor text, excluding note markers and cited article labels. */
export function commentaryWordCount(document: TextNode): number {
  const text = (node: TextNode): string => {
    if (node.type === "articleReference" || node.type === "footnoteReference" || node.type === "hardBreak") return " ";
    if (node.type === "text") return (node.text ?? "").replace(/\{\{fn:[1-9]\d{0,3}\}\}/g," ");
    return (node.content ?? []).map(text).join(node.type === "paragraph" || node.type === "heading" ? "" : " ");
  };
  let total = 0;
  for (const segment of words.segment(text(document))) if (segment.isWordLike) total++;
  return total;
}
