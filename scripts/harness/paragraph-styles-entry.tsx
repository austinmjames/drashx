// Paragraph styles in Export (#163). Synthetic; not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ParagraphStyles } from "../../app/projects/[slug]/export/paragraph-styles";
import { changeParagraphStyle } from "../../lib/export-paragraph-styles";
function Demo() { const [styles, set] = useState(changeParagraphStyle(undefined, "body", { fontSizeRem: 1, indentEm: 1.5, align: "justify" })); return <main className="min-h-[44rem] max-w-3xl p-4"><ParagraphStyles styles={styles} onChange={set} /></main>; }
createRoot(document.getElementById("root")!).render(<Demo />);
