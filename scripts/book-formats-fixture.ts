import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport } from "../lib/project-export-options";

const genesis = { id: 1, title: "Genesis", chapterCount: 50, sort: 1, work: 1, language: "he" };
const matthew = { id: 2, title: "Matthew", chapterCount: 28, sort: 2, work: 2, language: "grc" };
const text = (value: string, ...marks: string[]) => ({ type: "text", text: value, ...(marks.length ? { marks: marks.map(type => ({ type })) } : {}) });
const paragraph = (...content: unknown[]) => ({ type: "paragraph", content });

// Synthetic manuscript. SECRET-* values sit on fields the exporter must never print.
export const bookData: ExportData = {
  title: "Synthetic Book", notices: [], matter: [
    { id: 1, section: "front", kind: "dedication", position: 1, title: "Dedication", start_on_recto: true, content: { type: "doc", content: [paragraph(text("For the reader."))] }, project_page_footnotes: [] },
  ],
  projectIntros: [{ title: "Method", body: "", body_doc: { type: "doc", content: [
    paragraph(text("The "), text("Sabbath", "bold"), text(" theme joins Gen 2:1-3 and Exodus 20:8 & more <plainly>.")),
    { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [paragraph(text("First, see Buber.")), paragraph(text("Continued."))] }, { type: "listItem", content: [paragraph(text("Second", "italic"))] }] },
    { type: "blockquote", content: [paragraph(text("A quotation."), { type: "hardBreak" }, text("Second line."))] },
  ] } }],
  chapters: [
    { book: genesis, number: 1, verses: [
      { label: "1", original: "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים", translation: "In the beginning {{fn:7}}.", footnotes: [{ sort_order: 7, body: "Compare John 1:1." }],
        notes: [{ id: 1, kind: "lemma", title: null, lemma: "Beginning", body: "Read בָּרָא here {{fn:8}}. On שַׁבָּת see below.", commentary_footnotes: [{ sort_order: 8, body: "{{dx-footnote:v1}}Commentary *note*" }], ...({ author_id: "SECRET-AUTHOR", replies: ["SECRET-REPLY"] } as object) }] },
      { label: "2", original: "וְהָאָ֗רֶץ", translation: "And the earth.", footnotes: [], notes: [] },
    ] },
    { book: genesis, number: 2, verses: [{ label: "1", original: "וַיְכֻלּ֛וּ", translation: "Finished.", footnotes: [], notes: [{ id: 2, kind: "sidenote", title: "Rest", lemma: null, body: "Shabbat again; Gen 2:1-3 and Exod 20:8.", commentary_footnotes: [] }] }] },
    { book: matthew, number: 1, verses: [{ label: "1", original: "Βίβλος γενέσεως Ἰησοῦ Χριστοῦ", translation: "The genealogy.", footnotes: [], notes: [{ id: 3, kind: "note", title: null, lemma: null, body: "Buber cites Gen 5:1 and Gen 1:31–2:3.", commentary_footnotes: [] }] }] },
  ],
};
export const bookOptions = {
  ...defaultsForExport("Synthetic Book", [1, 2]), verseLayout:"stacked" as const, contentsPage: true, referenceIndex: true,
  subjectTerms: "Sabbath; Shabbat; שבת\nCreation\nRest", authorTerms: "Buber, Martin; Buber\nRashi",
};
