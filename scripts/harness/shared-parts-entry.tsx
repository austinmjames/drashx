// Shared dialog, fields and loading layouts (#497-#499). Synthetic; not part of the app.
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { actionButtonClass } from "../../app/components/action-button";
import { Field, inputClass } from "../../app/components/form-field";
import { ModalDialog } from "../../app/components/modal-dialog";
import { Switch, SwitchTrack } from "../../app/components/switch";
import { AnalyticsPreferences } from "../../app/components/analytics-preferences";
import { PublishedWorkShareButton } from "../../app/components/published-work-share";
import { OtherAuthorEditDialog } from "../../app/projects/[slug]/commentary/[book]/[chapter]/other-author-edit-dialog";
import { TranslationLockDialog } from "../../app/projects/[slug]/commentary/[book]/[chapter]/translation-lock-dialog";
import { PageLoading } from "../../app/components/page-loading";
import { ArticleActions } from "../../app/projects/[slug]/articles/article-actions";

function Demo() {
  const [open, setOpen] = useState(false), [on, setOn] = useState(true), [which, setWhich] = useState(""), first = useRef<HTMLInputElement>(null);
  return <div className="grid min-w-0 gap-4 p-4">
    <ArticleActions slug="synthetic" id={1} canUp={false} canDown />
    <button id="open" type="button" className={`${actionButtonClass("primary")} w-fit`} onClick={() => setOpen(true)}>Open sheet</button>
    <div className="grid max-w-md gap-1"><Switch label="Show selected published works" name="a" defaultChecked grouped /><Switch label="Show my bio to project collaborators" name="b" defaultChecked={false} grouped /><Switch label="Use a custom credit name" checked={on} onChange={setOn} /><Switch label="Unavailable" checked={false} onChange={setOn} disabled />
      <button type="button" role="switch" aria-checked={on} className="flex min-h-11 items-center justify-between text-sm" onClick={() => setOn(!on)}>Show resolved<SwitchTrack checked={on} /></button></div>
    <div className="flex flex-wrap gap-2"><AnalyticsPreferences verified /><PublishedWorkShareButton url="https://example.test/not-a-share" workKind="article" />{["lock", "name", "other"].map(id => <button key={id} id={id} type="button" className={actionButtonClass("tonal")} onClick={() => setWhich(id)}>{id}</button>)}</div>
    {which === "other" && <OtherAuthorEditDialog kind="reply" onContinue={() => setWhich("")} onCancel={() => setWhich("")} />}
    {(which === "lock" || which === "name") && <TranslationLockDialog edition="JPS 1917" naming={which === "name" ? { category: "Tanakh", original: "JPS 1917", initial: "My translation", familyChoices: [] } : undefined} onContinue={() => setWhich("")} onCancel={() => setWhich("")} />}
    <Field label="Title" help="Shown on the cover." helpId="h1"><input className={inputClass} aria-describedby="h1" defaultValue="ספר בראשית" dir="auto" /></Field>
    <Field label="Year" error="Enter a four-digit year." helpId="h2"><input className={inputClass} aria-invalid aria-describedby="h2" /></Field>
    {open && <ModalDialog sheet title="Rename this item" description="A synthetic sheet with a long body." initialFocus={first} onClose={() => setOpen(false)} footer={<><button type="button" className={actionButtonClass("quiet")} onClick={() => setOpen(false)}>Cancel</button><button type="button" className={actionButtonClass("primary")}>Save name</button></>}>
      <div className="mt-3 grid gap-3"><Field label="Name"><input ref={first} className={inputClass} /></Field>{Array.from({ length: 14 }, (_, i) => <p key={i} className="text-sm">Line {i + 1}: long content scrolls between the title and the buttons.</p>)}</div>
    </ModalDialog>}
    <PageLoading title="Publications" shape="list" back /><PageLoading title="Articles" shape="articles" />
  </div>;
}
createRoot(document.getElementById("root")!).render(<Demo />);
