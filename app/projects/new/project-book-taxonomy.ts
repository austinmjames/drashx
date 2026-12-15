import { LIBRARY_ROOTS, type LibraryCategory } from "@/data/library-catalog";
import type { CatalogBook } from "../book-picker";

export type BookChoiceNode = { key: string; title: string; hebrew?: string; ids: number[]; children: BookChoiceNode[] };

const hebrewBooks: Readonly<Record<string, string>> = {
  Gen: "בראשית", Exod: "שמות", Lev: "ויקרא", Num: "במדבר", Deut: "דברים",
  Josh: "יהושע", Judg: "שופטים", "1Sam": "שמואל א׳", "2Sam": "שמואל ב׳",
  "1Kgs": "מלכים א׳", "2Kgs": "מלכים ב׳", Isa: "ישעיהו", Jer: "ירמיהו", Ezek: "יחזקאל",
  Hos: "הושע", Joel: "יואל", Amos: "עמוס", Obad: "עובדיה", Jonah: "יונה", Mic: "מיכה",
  Nah: "נחום", Hab: "חבקוק", Zeph: "צפניה", Hag: "חגי", Zech: "זכריה", Mal: "מלאכי",
  Ps: "תהילים", Prov: "משלי", Job: "איוב", Song: "שיר השירים", Ruth: "רות",
  Lam: "איכה", Eccl: "קהלת", Esth: "אסתר", Dan: "דניאל", Ezra: "עזרא", Neh: "נחמיה",
  "1Chr": "דברי הימים א׳", "2Chr": "דברי הימים ב׳",
};

const bilingual: Readonly<Record<string, { hebrew: string; title: string }>> = {
  tanakh: { hebrew: "תנ״ך", title: "Old Testament" },
  torah: { hebrew: "תורה", title: "Torah" },
  neviim: { hebrew: "נביאים", title: "Prophets" },
  ketuvim: { hebrew: "כתובים", title: "Writings" },
};

export function projectBookTaxonomy(books: (CatalogBook & { slug: string })[]): BookChoiceNode[] {
  const bySlug = new Map(books.map(book => [book.slug, book]));
  const used = new Set<number>();
  const leaf = (book: CatalogBook): BookChoiceNode => ({
    key: `book:${book.id}`, title: book.title, hebrew: hebrewBooks[book.osisCode], ids: [book.id], children: [],
  });
  function category(node: LibraryCategory): BookChoiceNode {
    const children = [
      ...node.children.map(category).filter(child => child.ids.length),
      ...node.books.flatMap(slug => {
        const book = bySlug.get(slug);
        if (!book) return [];
        used.add(book.id);
        return [leaf(book)];
      }),
    ];
    const label = bilingual[node.slug];
    return { key: node.slug, title: label?.title ?? node.name, hebrew: label?.hebrew, ids: children.flatMap(child => child.ids), children };
  }
  const roots = LIBRARY_ROOTS.map(category).filter(root => root.ids.length);
  const otherWorks = new Map<number, BookChoiceNode>();
  for (const book of books) {
    if (used.has(book.id)) continue;
    const work = otherWorks.get(book.workId) ?? { key: `work:${book.workId}`, title: book.workTitle, ids: [], children: [] };
    work.children.push(leaf(book));
    work.ids.push(book.id);
    otherWorks.set(book.workId, work);
  }
  return [...roots, ...otherWorks.values()];
}
