"use client";

import { Copy, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import type { ActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import { changeGuestDrafts, guestPassageLabel } from "@/lib/guest-drafts-client";
import { discardGuestDraft, guestDraftStorage, type GuestDraft } from "@/lib/guest-reader-drafts";

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); showActionToast("Text copied."); } catch { showActionToast("Could not copy. Select the text instead.", "error"); }
}
const icon = "size-4";

/** One draft kept in this browser. Its words are plain text and are never shown before the person opens the list. */
export function GuestDraftRow({ draft, confirm, onEdit, label = false, choice, status }: { draft: GuestDraft; confirm: (request: ActionConfirmation) => Promise<boolean>; onEdit?: () => void; /** Name the passage and the kind. */ label?: boolean; choice?: ReactNode; status?: ReactNode }) {
  const name = guestPassageLabel(draft.passage);
  async function remove() {
    if (!(await confirm({ title: "Delete this draft?", description: "It is only in this browser and cannot be restored.", action: "Delete draft", destructive: true }))) return;
    const result = await changeGuestDrafts(() => discardGuestDraft(guestDraftStorage(), draft));
    showActionToast(result.ok ? "Draft deleted." : "This draft changed in another tab. Nothing was deleted.", result.ok ? "success" : "error");
  }
  const titled = label || Boolean(choice);
  const actions = <div className="flex min-w-0 items-center justify-end gap-1">
      {choice ?? (label && <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{name}<span className="font-normal text-fg-secondary"> · {draft.kind === "note" ? "Note" : "Commentary"}</span></span>)}
      {onEdit && !draft.claim && <button type="button" aria-label={`Edit draft for ${name}`} title="Edit" onClick={onEdit} className={actionButtonClass("quiet", true)}><Pencil aria-hidden="true" strokeWidth={1.5} className={icon} /></button>}
      <button type="button" aria-label={`Copy draft for ${name}`} title="Copy" onClick={() => void copyText(draft.body)} className={actionButtonClass("quiet", true)}><Copy aria-hidden="true" strokeWidth={1.5} className={icon} /></button>
      <button type="button" aria-label={`Delete draft for ${name}`} title="Delete" onClick={() => void remove()} className={actionButtonClass("quiet", true)}><Trash2 aria-hidden="true" strokeWidth={1.5} className={icon} /></button>
    </div>;
  return <li className="grid min-w-0 gap-1 py-2">
    {titled && actions}
    <p dir="auto" className="max-h-40 min-w-0 overflow-y-auto text-sm leading-6 whitespace-pre-wrap text-fg-primary wrap-anywhere">{draft.body}</p>
    {status}
    {!titled && actions}
  </li>;
}
