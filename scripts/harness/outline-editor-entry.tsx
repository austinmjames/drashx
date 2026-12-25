// Claude (#159): isolated synthetic harness page for the outline editor. Not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { OutlineEditor, type OutlineEditorNode } from "../../app/components/outline-editor";

const n = (id: string, parentId: string | null, sortOrder: number, title: string): OutlineEditorNode => ({ id, parentId, sortOrder, title });
const start = [
  n("a", null, 0, "Part one"), n("a1", "a", 0, "מָבוֹא לְסֵפֶר רוּת"), n("a2", "a", 1, "Εἰσαγωγὴ εἰς τὸν λόγος"),
  n("b", null, 1, "Part two"), n("c", null, 2, "AnExtremelyLongUnbrokenSyntheticHeadingToCheckWrappingOnNarrowPhoneScreensWithoutScrolling"),
  ...Array.from({ length: 6 }, (_, i) => n(`d${i}`, i ? `d${i - 1}` : "c", 0, `Nested level ${i + 2}`)),
];

function Harness() {
  const [value, setValue] = useState(start), [writes, setWrites] = useState(0), [cancelled, setCancelled] = useState(0);
  return <main className="mx-auto max-w-2xl p-3">
    <output id="state" data-same={value === start} data-writes={writes} data-cancelled={cancelled} data-order={JSON.stringify(value.map(x => [x.id, x.parentId, x.sortOrder]))} />
    <OutlineEditor value={value} onChange={next => { setValue(next); setWrites(count => count + 1); }} onCancel={() => setCancelled(count => count + 1)} />
  </main>;
}
createRoot(document.getElementById("root")!).render(<Harness />);
