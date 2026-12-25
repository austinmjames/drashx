// Small, safe XML reading for files people choose (#167, #191). No document types, nothing fetched.
import { XMLParser, XMLValidator } from "fast-xml-parser";

export type Element = { name: string; attrs: Record<string, string>; children: Element[]; text: string };
const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: "", parseTagValue: false, parseAttributeValue: false, trimValues: false, processEntities: false, ignoreDeclaration: true, ignorePiTags: true });
const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text: string) => text.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos));/giu, (whole, hex, decimal, word) => {
  if (word) return named[word.toLowerCase()];
  const code = hex ? parseInt(hex, 16) : Number(decimal);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});
function toElements(nodes: unknown[]): Element[] {
  return nodes.map(node => {
    const record = node as Record<string, unknown>, name = Object.keys(record).find(key => key !== ":@") ?? "";
    if (name === "#text") return { name, attrs: {}, children: [], text: decode(String(record[name])) };
    const attrs = Object.fromEntries(Object.entries((record[":@"] ?? {}) as Record<string, string>).map(([key, value]) => [key, decode(String(value))]));
    return { name, attrs, children: toElements(record[name] as unknown[]), text: "" };
  });
}
/** Throws when the file is not plain, well-formed XML. */
export function parseXml(bytes: Uint8Array): Element {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  const text = new TextDecoder(utf16).decode(bytes);
  // Word never writes a document type, and one can define endless text.
  if (/<!(?:DOCTYPE|ENTITY)/iu.test(text) || XMLValidator.validate(text) !== true) throw new Error("Unreadable XML");
  const root = toElements(parser.parse(text) as unknown[]).find(element => element.name !== "#text");
  if (!root) throw new Error("Unreadable XML");
  return root;
}
export const child = (element: Element | undefined, name: string) => element?.children.find(item => item.name === name);
export const all = (element: Element | undefined, name: string) => element?.children.filter(item => item.name === name) ?? [];
