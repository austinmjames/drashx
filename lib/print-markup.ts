// Reads the print renderer's own HTML back into a small tree, so Word and EPUB use exactly the
// same authorized content as the PDF. This is not a general HTML parser: input is always markup
// that project-export-content or project-research-print already escaped.
export type MarkupElement = { tag: string; attrs: Record<string, string>; children: MarkupNode[] };
export type MarkupNode = string | MarkupElement;

const VOID = new Set(["br", "hr", "img", "col"]);
const ENTITY: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
const decode = (text: string) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/giu, (whole, hex, dec, name) =>
  hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITY[String(name).toLowerCase()] ?? whole);

export function parseMarkup(html: string): MarkupNode[] {
  const root: MarkupElement = { tag: "", attrs: {}, children: [] };
  const stack = [root];
  const push = (text: string) => { if (text) stack.at(-1)!.children.push(decode(text)); };
  const tags = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>/gu;
  let at = 0;
  for (const match of html.matchAll(tags)) {
    push(html.slice(at, match.index));
    at = match.index + match[0].length;
    const [, closing, tag, rawAttrs, selfClosing] = match;
    if (closing) {
      const open = stack.findLastIndex(node => node.tag === tag);
      if (open > 0) stack.length = open;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const [, key, value] of rawAttrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/gu)) attrs[key] = decode(value ?? "");
    const node: MarkupElement = { tag, attrs, children: [] };
    stack.at(-1)!.children.push(node);
    if (!selfClosing && !VOID.has(tag)) stack.push(node);
  }
  push(html.slice(at));
  return root.children;
}

const BLOCK = new Set(["p", "div", "h1", "h2", "h3", "h4", "li", "blockquote", "tr", "ul", "ol", "table", "br"]);
export function markupText(nodes: readonly MarkupNode[]): string {
  return nodes.map(node => typeof node === "string" ? node : `${BLOCK.has(node.tag) ? "\n" : ""}${markupText(node.children)}${BLOCK.has(node.tag) ? "\n" : ""}`).join("");
}
