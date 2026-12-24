// Synthetic export studio (#193, #195, #196, #197, #198, #200). Not part of the app.
import { createRoot } from "react-dom/client";
import { ExportStudio } from "../../app/projects/[slug]/export/studio";
import { layoutSettings } from "../../lib/project-tools";
import { defaultsForExport } from "../../lib/project-export-options";

const books = [{ id: 1, slug: "genesis", title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "hbo" }];
const options = { ...defaultsForExport("Synthetic Book", [1]), contentsPage: true, subjectTerms: "Sabbath; Shabbat; שבת" };
const tools = { project: 1, canRecord: true, layouts: { canEdit: true, revision: 1, body: [{ id: "l-1", name: "Study edition", settings: { ...layoutSettings(options), trim: 0 } }] },
  editions: [{ number: 2, createdAt: "2026-12-20T10:00:00Z", snapshot: { metadata: [["title", "Synthetic Book"], ["edition", "Second edition"]], details: { books: 1, trim: "6 × 9 in" } } }, { number: 1, createdAt: "2026-11-20T10:00:00Z", snapshot: { metadata: [["title", "Synthetic Book"]] } }] };
createRoot(document.getElementById("root")!).render(<main className="p-4"><ExportStudio options={options} books={books} projectNumbering="hebrew" taxonomy={[]} coverage={null} readerNaming="neutral" canEdit endpoint="/synthetic" tools={tools} /></main>);
