export const pageKinds = {
  title: "Title page", copyright: "Copyright", dedication: "Dedication",
  author: "About the author", preface: "Preface", "translator-introduction": "Translator’s introduction",
  "commentary-introduction": "Commentary introduction", "how-to": "How to use this book",
  abbreviations: "Abbreviations", acknowledgments: "Acknowledgments", appendix: "Appendix article",
  glossary: "Glossary", bibliography: "Bibliography", index: "Index", custom: "Custom",
} as const;

export type BookNode = {
  type: string;
  text?: string;
  content?: BookNode[];
  attrs?: { level?: number; dir?: string; lang?: string };
  marks?: { type: string; attrs?: { lang: string } }[];
};

function inline(text: string): BookNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|\[(?:he|grc):[^\]]+\])/).filter(Boolean).map((part) => {
    const language = part.match(/^\[(he|grc):(.+)\]$/);
    if (language) return { type: "text", text: language[2], marks: [{ type: "language", attrs: { lang: language[1] } }] };
    const mark = part.startsWith("**") && part.endsWith("**") ? ["bold", 2] as const
      : part.startsWith("__") && part.endsWith("__") ? ["underline", 2] as const
      : part.startsWith("*") && part.endsWith("*") ? ["italic", 1] as const : null;
    return mark ? { type: "text", text: part.slice(mark[1], -mark[1]), marks: [{ type: mark[0] }] } : { type: "text", text: part };
  });
}

export function parseBookPage(source: string): BookNode {
  const content: BookNode[] = [];
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const list = line.match(/^(-|\d+\.) (.+)$/);
    if (list) {
      const type = list[1] === "-" ? "bulletList" : "orderedList";
      const prev = content.at(-1);
      const child = { type: "listItem", content: [{ type: "paragraph", content: inline(list[2]) }] };
      if (prev?.type === type) prev.content?.push(child);
      else content.push({ type, content: [child] });
      continue;
    }
    const heading = line.match(/^(#{2,3}) (.+)$/);
    if (heading) content.push({ type: "heading", attrs: { level: heading[1].length }, content: inline(heading[2]) });
    else if (line.startsWith("> ")) content.push({ type: "blockquote", content: [{ type: "paragraph", content: inline(line.slice(2)) }] });
    else if (line.startsWith("[rtl] ")) content.push({ type: "paragraph", attrs: { dir: "rtl" }, content: inline(line.slice(6)) });
    else content.push({ type: "paragraph", content: inline(line) });
  }
  return { type: "doc", content };
}

export function formatBookPage(node: BookNode): string {
  const children = (node.content ?? []).map(formatBookPage);
  switch (node.type) {
    case "doc": return children.join("\n\n");
    case "heading": return `${"#".repeat(node.attrs?.level === 3 ? 3 : 2)} ${children.join("")}`;
    case "paragraph": return (node.attrs?.dir === "rtl" ? "[rtl] " : "") + children.join("");
    case "blockquote": return children.map((text) => "> " + text).join("\n");
    case "bulletList": return children.map((text) => "- " + text).join("\n");
    case "orderedList": return children.map((text, i) => `${i + 1}. ${text}`).join("\n");
    case "text": return (node.marks ?? []).reduce((text, mark) => {
      if (mark.type === "language" && mark.attrs) return `[${mark.attrs.lang}:${text}]`;
      const wrapper = { bold: "**", underline: "__", italic: "*" }[mark.type];
      return wrapper ? wrapper + text + wrapper : text;
    }, node.text ?? "");
    default: return children.join("");
  }
}
