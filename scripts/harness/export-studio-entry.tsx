// Synthetic export studio (#193, #195, #196, #197, #198, #200). Not part of the app.
import { createRoot } from "react-dom/client";
import { ExportStudio } from "../../app/projects/[slug]/export/studio";
import { defaultsForExport } from "../../lib/project-export-options";

const books = [{ id: 1, slug: "genesis", title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" }];
const options = { ...defaultsForExport("Synthetic Book", [1]), contentsPage: true, subjectTerms: "Sabbath; Shabbat; שבת" };
createRoot(document.getElementById("root")!).render(<main className="p-4"><ExportStudio options={options} books={books} projectNumbering="hebrew" taxonomy={[]} coverage={null} readerNaming="neutral" canEdit endpoint="/synthetic" /></main>);
