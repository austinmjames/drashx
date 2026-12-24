// Shared dialog, fields and loading layouts (#497-#499). Synthetic; not part of the app.
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { actionButtonClass } from "../../app/components/action-button";
import { Field, inputClass } from "../../app/components/form-field";
import { ModalDialog } from "../../app/components/modal-dialog";
import { PageLoading } from "../../app/components/page-loading";
import { ArticleActions } from "../../app/projects/[slug]/articles/article-actions";

function Demo() {
  const [open, setOpen] = useState(false), first = useRef<HTMLInputElement>(null);
  return <div className="grid min-w-0 gap-4 p-4">
    <ArticleActions slug="synthetic" id={1} canUp={false} canDown />
    <button id="open" type="button" className={`${actionButtonClass("primary")} w-fit`} onClick={() => setOpen(true)}>Open sheet</button>
    <Field label="Title" help="Shown on the cover." helpId="h1"><input className={inputClass} aria-describedby="h1" defaultValue="ספר בראשית" dir="auto" /></Field>
    <Field label="Year" error="Enter a four-digit year." helpId="h2"><input className={inputClass} aria-invalid aria-describedby="h2" /></Field>
    {open && <ModalDialog sheet title="Rename this item" description="A synthetic sheet with a long body." initialFocus={first} onClose={() => setOpen(false)} footer={<><button type="button" className={actionButtonClass("quiet")} onClick={() => setOpen(false)}>Cancel</button><button type="button" className={actionButtonClass("primary")}>Save name</button></>}>
      <div className="mt-3 grid gap-3"><Field label="Name"><input ref={first} className={inputClass} /></Field>{Array.from({ length: 14 }, (_, i) => <p key={i} className="text-sm">Line {i + 1}: long content scrolls between the title and the buttons.</p>)}</div>
    </ModalDialog>}
    <PageLoading title="Publications" shape="list" back /><PageLoading title="Articles" shape="split" />
  </div>;
}
createRoot(document.getElementById("root")!).render(<Demo />);
