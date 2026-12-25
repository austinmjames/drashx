// Removing a collaborator (#279) with synthetic counts. Not part of the app.
import { createRoot } from "react-dom/client";
import { RemoveMember } from "../../app/projects/[slug]/remove-member";
createRoot(document.getElementById("root")!).render(<main className="min-h-[44rem] p-4"><RemoveMember name="Synthetic Collaborator"
  preview={async () => ({ commentary: 12, commentary_placeholders: 3, commentary_skipped: 1, replies: 8, translations: 4, translations_skipped: 2 })}
  remove={async () => ({ ok: false, stale: true, error: "Their work changed since you opened this. Nothing was removed. Check the new numbers." })} /></main>);
