// Quiet edit, clear and conflict controls across account, project and reader (#565). Synthetic; not part of the app.
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { infoPillClass } from "../../app/components/neutral-pill";
import { ProjectAnnouncementDiscussion } from "../../app/components/project-announcement-discussion";
import { ProjectSupportSettings } from "../../app/components/project-support-settings";
import { TranslationEditAffordance } from "../../app/projects/[slug]/commentary/[book]/[chapter]/translation-edit-affordance";
import { ExportBookSelection } from "../../app/projects/[slug]/export/book-selection";
import { InlineProjectDetail } from "../../app/projects/[slug]/inline-project-detail";
import { NamedTranslationName } from "../../app/projects/[slug]/named-translation-names";
import { TranslationFamilySettings } from "../../app/projects/[slug]/translation-family-settings";
import { InlineAccountName } from "../../app/settings/inline-account-name";

const book = { key: "gen", title: "Genesis", hebrew: "בראשית", ids: [1], children: [] };
function Demo() {
  const edit = useRef<HTMLButtonElement>(null), [ids, setIds] = useState([1]);
  return <div className="grid min-w-0 gap-4 p-3">
    <InlineAccountName initial={{ name: "Example Author", revision: "1" }} save={async () => ({ ok: false, kind: "conflict", message: "The name was changed elsewhere.", snapshot: { name: "Another name", revision: "2" } })} />
    <InlineProjectDetail field="description" initial={{ value: "A short description.", revision: "1" }} save={async () => ({ ok: true, snapshot: { value: "Changed", revision: "2" } })} />
    <NamedTranslationName initial={{ workId: 1, workSlug: "tanakh", workTitle: "Tanakh", editionId: 1, name: "Study edition", revision: 1, baseEdition: "standard" as never, originalSlug: "jps1917", legacy: false, consistent: true }} save={async () => ({ error: "Synthetic failure." }) as never} />
    <TranslationFamilySettings slug="example" editable items={[1, 2].map(id => ({ editionId: id, editionRevision: 1, workId: id, workTitle: id === 1 ? "Tanakh" : "New Testament", name: "Study edition", familyId: 1, familyRevision: 1 }))} />
    <ProjectSupportSettings projectId={1} slug="example" state={{ url: "https://example.com", revision: 1, published: false }} />
    <ProjectAnnouncementDiscussion publicId="example" announcementId="1" signedIn initial={{ id: "1", likeCount: 2, commentCount: 0, liked: true, canInteract: true }} />
    <ExportBookSelection roots={[{ key: "torah", title: "Torah", ids: [1], children: [book] }]} books={[{ id: 1, slug: "genesis", title: "Genesis" }]} coverage={{ 1: { commentary: true, translated: false } }} naming="neutral" ids={ids} onChange={setIds} />
    <TranslationEditAffordance label="Edit translation of verse 1" onEdit={() => {}} triggerRef={edit}><p>In the beginning God created the heaven and the earth.</p></TranslationEditAffordance>
    <div dir="rtl" lang="he" className="flex flex-wrap gap-2"><span className={infoPillClass}>טיוטה</span><kbd className={`${infoPillClass} font-mono`}>Ctrl + K</kbd></div>
  </div>;
}
createRoot(document.getElementById("root")!).render(<Demo />);
