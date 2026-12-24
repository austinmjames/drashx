// Claude (#156): isolated synthetic harness page for the citation picker. Not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CitationPicker } from "../../app/components/citation-picker";
import { normalizeCitations } from "../../lib/citation-records";

const { records } = normalizeCitations([
  { kind: "book", title: "Synthetic Commentary on Ruth", authors: ["A. Example"], year: 2001, publisher: "Test Press" },
  { kind: "article", title: "מָבוֹא לְסֵפֶר רוּת", authors: ["דוגמה כהן"], containerTitle: "Journal" },
  { kind: "web", title: "Εἰσαγωγὴ εἰς τὸν λόγος", url: "https://example.org/a", accessed: "2026-01-02" },
  { kind: "book", title: "AnExtremelyLongUnbrokenSyntheticTitleToCheckWrappingOnNarrowPhoneScreensWithoutSidewaysScrolling" },
  ...Array.from({ length: 30 }, (_, i) => ({ kind: "book", title: `Filler volume ${i + 1}` })),
]);

function Harness() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("none");
  const [selected, setSelected] = useState<string>();
  return <main className="p-4">
    <button id="opener" type="button" className="min-h-11 rounded-full border border-border-control px-4" onClick={() => { setResult("none"); setOpen(true); }}>Add source</button>
    <output id="result">{result}</output>
    <CitationPicker open={open} records={records} selectedId={selected} onSelect={id => { setSelected(id); setResult(id); setOpen(false); }} onCancel={() => { setResult("cancelled"); setOpen(false); }} />
  </main>;
}
createRoot(document.getElementById("root")!).render(<Harness />);
