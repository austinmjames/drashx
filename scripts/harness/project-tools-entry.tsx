// Synthetic project tools (#153, #156-#160, #183-#188). Not part of the app.
import { createRoot } from "react-dom/client";
import { AlignmentTool } from "../../app/projects/[slug]/tools/alignment-tool";
import { ApprovalsTool } from "../../app/projects/[slug]/tools/approvals-tool";
import { ChecksReport, Section } from "../../app/projects/[slug]/tools/checks-report";
import { DocumentList } from "../../app/projects/[slug]/tools/document-list";
import { HistoryTool } from "../../app/projects/[slug]/tools/history-tool";
import { OutlineTool } from "../../app/projects/[slug]/tools/outline-tool";
import { PassagePicker } from "../../app/projects/[slug]/tools/passage-picker";
import { TextChecks } from "../../app/projects/[slug]/tools/text-checks";
import { checkTranslationText } from "../../lib/translation-text-check";
import { normalizeDocument } from "../../lib/project-tools";

const long = "AnExtremelyLongUnbrokenSyntheticHeadingToCheckWrappingOnNarrowPhoneScreens";
const doc = (kind: Parameters<typeof normalizeDocument>[0], input: unknown[]) => ({ canEdit: true, revision: 1, body: normalizeDocument(kind, input).body as never[] });
const sources = doc("sources", [{ kind: "book", title: "Ich und Du", authors: ["Buber, Martin"], year: 1923 }, { kind:"article",entityId:1, title: "עיונים בתהלים", authors: ["כהן, דוד"], containerTitle: "תרביץ", volume: "4", year: 1990 }, { kind: "web", title: long, authors: [], url: `https://example.org/${long}` }]);
const glossary = doc("glossary", [{ id: "g-1", term: "חֶסֶד", translation: "steadfast love; kindness", locale: "he" }, { id: "g-2", term: "λόγος", translation: long, locale: "grc", caseRule: "exact", tags: ["ספר תהילים", "Theology", long.slice(0, 40)], note: "First line.\nשורה שנייה." }]);
const style = doc("style_guide", [{ language: "he", term: "יהוה", rendering: "the LORD", note: "Small capitals in print." }]);
const outline = doc("outline", [{ id: "a", parentId: null, sortOrder: 0, title: "Part one" }, { id: "b", parentId: "a", sortOrder: 0, title: "מבוא לספר" }]);
const verse = { osis: "Gen.1.1", original: "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃", translation: "In the beginning God created the heavens and the earth." };
const reference = { slug: "genesis", title: "Genesis", chapter: 1, verse: "1" }, at = "2026-12-20T10:00:00Z";
const place = { slug: "synthetic", book: "genesis", title: "Genesis", chapterHref: (chapter: number) => `#${chapter}` };
const check = (number: number, extra = {}) => ({ chapter: 1 + Math.floor(number / 10), number, label: String(number), omitted: false, base: "Base", fromSelected: true, ...extra });
const text = checkTranslationText([check(1, { own: " " }), check(2, { base: "" }), check(3, { fromSelected: false }), check(4, { base: "", own: "שלום" }), check(6)]);
const many = checkTranslationText([check(119, { own: "" }), ...Array.from({ length: 45 }, (_, i) => check(i + 1, { base: "" }))]);
const Block = ({ name, children }: { name: string; children: React.ReactNode }) => <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3"><h1 className="text-2xl font-semibold">{name}</h1>{children}</section>;
createRoot(document.getElementById("root")!).render(<main className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-5">
  <Block name="Sources"><DocumentList project={1} kind="sources" initial={sources} /></Block>
  <Block name="Glossary"><DocumentList project={1} kind="glossary" initial={glossary} /></Block>
  <Block name="Style guide"><DocumentList project={1} kind="style_guide" initial={style} /></Block>
  <Block name="Outline"><OutlineTool project={1} slug="synthetic" books={[{ slug: "genesis", title: "Genesis", chapters: 50 }]} initial={outline} /></Block>
  <Block name="Word alignment"><PassagePicker books={[{ slug: "genesis", title: "Genesis", chapters: 50 }]} book="genesis" chapter={1} verse="1" verses={["1", "2"]} /><AlignmentTool project={1} verse={verse} language="he" initial={{ canEdit: true, revision: 1, body: [{ source: verse.original.split(/\s+/u), target: verse.translation.split(/\s+/u), links: [{ id: "w-0", source: [{ start: 0, end: 0 }], target: [{ start: 0, end: 2 }] }] }] }} /></Block>
  <Block name="Translation checks"><ChecksReport title="Genesis 1" editorHref="#" place={place} input={{ text, language: "he", rules: 2, terms: [{ term: "חֶסֶד", language: "he", renderings: ["steadfast love", "kindness"], refs: ["2", "5"] }], consistency: [{ term: "אוֹר", renderings: [{ form: "light", refs: ["Gen 1:3"] }, { form: "brightness", refs: ["Gen 1:4"] }] }],
    verses: [{ label: "1", base: "In the beginning God created the heaven and the earth.", translation: verse.translation, edited: true }, { label: "2", base: "", translation: "", edited: false }, { label: "3", base: "Light", translation: "Light", edited: false }] }} /></Block>
  <Block name="Whole book"><Section title="Missing text" count="46 verses"><TextChecks check={many} place={place} whole /></Section><Section title="Missing text" count="0 verses"><TextChecks check={checkTranslationText([check(1)])} place={place} whole /></Section></Block>
  <Block name="Approvals"><ApprovalsTool project={1} slug="synthetic" book="genesis" chapters={[1, 2, 3, 4].map(number => ({ id: number, number }))} names={{ u: long }} initial={{ canEdit: true, canApprove: true, reviews: (["in_review", "changes_requested", "approved"] as const).map((state, i) => ({ chapterId: i + 1, state, revision: 1, updatedAt: at, updatedBy: "u" })) }} /></Block>
  <Block name="Version history"><HistoryTool project={1} slug="synthetic" names={{ u: "Synthetic Editor" }} initial={[{ id: 2, kind: "commentary", entityId: 1, title: "", replacedAt: at, replacedBy: "u", canRestore: true, reference }, { id: 1, kind: "article", entityId: 2, title: long, replacedAt: at, replacedBy: null, canRestore: true, reference: null }]} /></Block>
</main>);
