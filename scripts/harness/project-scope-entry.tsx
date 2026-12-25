// The public project scope (#653) with no, four and seventy synthetic texts. Not part of the app.
import { createRoot } from "react-dom/client";
import { PublishedProjectScope } from "../../app/components/project-public-scope";

const count = Number(new URLSearchParams(location.search).get("texts") ?? 70), longName = "Synthetic collection with an unusually long title that has to wrap on a narrow phone";
const items = Array.from({ length: count }, (_, i) => ({ title: i === 1 ? longName : i === 2 ? "ספר לדוגמה" : `Synthetic book ${i + 1}`, translation: i % 9 === 0 ? "Synthetic translation" : null, total: 1000 + i, covered: i * 7 }));
createRoot(document.getElementById("root")!).render(<main className="mx-auto grid w-full min-w-0 max-w-5xl gap-4 px-4 py-5">
  <PublishedProjectScope summary={{ scope: true, completion: true, names: true, items, total: { total: 70_000, covered: 16_905 } }} />
  <div id="after" className="h-[120dvh] rounded-2xl bg-md-surface-container p-4">The rest of the page</div>
</main>);
