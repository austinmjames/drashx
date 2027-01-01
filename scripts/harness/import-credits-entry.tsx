// Synthetic import review (#583) and export credits (#378), chosen by the address hash. Not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ExportCreditsFields } from "../../app/projects/[slug]/export/credits-fields";
import { ImportReviewClient } from "../../app/projects/[slug]/import/import-review-client";
import type { ImportReceipt } from "../../lib/project-import-review";
import type { ExportCredit } from "../../lib/export-credits";

function Credits({ name }: { name: string }) {
  const key = `credits-${name}`;
  const [rows, setRows] = useState<ExportCredit[]>(() => JSON.parse(localStorage.getItem(key) ?? "[]"));
  return <section aria-label={name}><ExportCreditsFields credits={rows} onChange={next => { setRows(next); localStorage.setItem(key, JSON.stringify(next)); }} /></section>;
}
createRoot(document.getElementById("root")!).render(<main className="mx-auto grid max-w-3xl gap-6 p-4">
  <div className="sticky top-0 z-10 h-16 bg-canvas" data-header />
  {location.hash === "#credits" ? <><Credits name="First project" /><Credits name="Second project" /></> :
    <ImportReviewClient pro slug="synthetic" projectTitle="Synthetic project" allowed={["commentary", "translation"]} defaultNumbering="hebrew" history={(window as { past?: ImportReceipt[] }).past} />}
</main>);
