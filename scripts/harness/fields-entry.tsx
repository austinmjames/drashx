// Shared fields in every state, plus the inline name editors (#497). Synthetic; not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Field, inputClass } from "../../app/components/form-field";
import { NamedEditionMetadataFields } from "../../app/components/named-edition-metadata-fields";
import { SelectMenu } from "../../app/components/select-menu";
import { Switch } from "../../app/components/switch";
import { InlineProjectDetail } from "../../app/projects/[slug]/inline-project-detail";
import { InlineAccountName } from "../../app/settings/inline-account-name";

function Fields({ rtl = false }: { rtl?: boolean }) {
  const [year, setYear] = useState("0"), [short, setShort] = useState("MNT"), [kind, setKind] = useState("one"), [on, setOn] = useState(true);
  return <section dir={rtl ? "rtl" : "ltr"} lang={rtl ? "he" : "en"} data-fields={rtl ? "rtl" : "ltr"} className="grid min-w-0 content-start gap-3">
    <Field label={rtl ? "שם" : "Name"}><input className={inputClass} defaultValue={rtl ? "דוגמה" : "Example"} /></Field>
    <Field label={rtl ? "פסוקים" : "Verses"} help={rtl ? "אפשר להשאיר ריק." : "You can leave this empty."}><input className={inputClass} /></Field>
    <Field label={rtl ? "פסוק" : "Passage"} error={rtl ? "הפסוק לא נמצא." : "That passage was not found."}><input className={inputClass} defaultValue="Gen 99:1" /></Field>
    <Field label={rtl ? "הערה" : "Note"} error={rtl ? "ארוך מדי." : "This is too long."}><textarea rows={2} className={inputClass} defaultValue="Text" /></Field>
    <Field label={rtl ? "נעול" : "Not available"}><input disabled className={inputClass} defaultValue="Locked" /></Field>
    <SelectMenu label={rtl ? "סוג" : "Kind"} value={kind} onChange={setKind} options={[{ value: "one", label: rtl ? "ראשון" : "First" }, { value: "two", label: rtl ? "שני" : "Second" }]} />
    <Switch label={rtl ? "ציבורי" : "Public"} checked={on} onChange={setOn} />
    <NamedEditionMetadataFields abbreviation={short} editionYear={year} onAbbreviation={setShort} onEditionYear={setYear} />
    <InlineAccountName initial={{ name: "Example Author", revision: "1" }} save={async () => ({ ok: false, kind: "invalid", message: "Enter your full name." })} />
    <InlineProjectDetail field="description" initial={{ value: "A short description.", revision: "1" }} save={async () => ({ ok: false, kind: "invalid", message: "Use a shorter description." })} />
  </section>;
}
createRoot(document.getElementById("root")!).render(<div className="grid min-w-0 gap-6 p-3 md:grid-cols-2"><Fields /><Fields rtl /></div>);
