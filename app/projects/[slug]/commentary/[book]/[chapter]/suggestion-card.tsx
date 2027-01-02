import { Check, X } from "lucide-react";
import { StatusNotice } from "@/app/components/status-notice";
import { actionButtonClass } from "@/app/components/action-button";
import type { RevisionChange } from "@/lib/revision-changes";
import { WordingComparison } from "../../../tools/wording-comparison";
import { StudioActionForm, type StudioAction } from "./studio-action-form";

/** Proposed wording for a note or an article (#154): what would change, and the choice for whoever can change it. */
export function SuggestionCard({ suggestion, verse, kind = "commentary", reason, blocked, action, mine, from, waitingFor }: {
  suggestion: { reply: number; entry: number; changes: RevisionChange[]; formatting: boolean; outdated: boolean; canDecide: boolean; seen: string };
  verse?: number; kind?: "commentary" | "article" | "translation"; reason?: string | null; /** Why it cannot be accepted yet. */ blocked?: string; action: StudioAction; mine: boolean; from: string; waitingFor: string;
}) {
  const { reply, entry, changes, formatting, outdated, canDecide, seen } = suggestion;
  const fields = (op: string) => <>
    <input type="hidden" name="op" value={kind === "translation" ? `${op}-translation` : op} />{verse !== undefined && <input type="hidden" name="verse" value={verse} />}
    <input type="hidden" name="entry" value={entry} /><input type="hidden" name="reply" value={reply} />
  </>;
  return <section data-suggested-edit={reply} aria-label={`Suggested edit from ${from}`} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 text-sm">
    <h4 className="font-semibold">Suggested edit <span className="font-normal text-fg-secondary-elevated">· <bdi>{from}</bdi></span></h4>
    {changes.map((change, index) => <div key={index} className="grid min-w-0 gap-1">
      {(changes.some(item => item.label !== "Text") && change.label !== changes[index - 1]?.label) && <h5 className="text-xs font-medium text-fg-secondary-elevated">{change.label}</h5>}
      <WordingComparison before={change.before} after={change.after} />
    </div>)}
    {reason && <p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-fg-secondary-elevated">{reason}</p>}
    {formatting && <p className="text-fg-secondary-elevated">{changes.length ? kind === "article" ? "Formatting changes too." : "Formatting or the passage it covers changes too." : kind === "article" ? "Only the formatting changes." : "Only the formatting or the passage it covers changes."}</p>}
    {outdated && <StatusNotice tone="warning">The {kind} changed after this was suggested, so it cannot be accepted.</StatusNotice>}
    {canDecide && !outdated && blocked && <p className="text-fg-secondary-elevated">{blocked}</p>}
    {canDecide ? <div className="flex flex-wrap items-start justify-end gap-2">
      <StudioActionForm action={action}>{fields("decline-suggestion")}
        <button type="submit" className={actionButtonClass("quiet")}><X aria-hidden="true" className="size-4" /> Decline</button>
      </StudioActionForm>
      {!outdated && !blocked && <StudioActionForm action={action}>{fields("accept-suggestion")}<input type="hidden" name="seen" value={seen} />
        <button type="submit" className={actionButtonClass("primary")}><Check aria-hidden="true" className="size-4" /> Accept edit</button>
      </StudioActionForm>}
    </div> : mine && <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-fg-secondary-elevated">Waiting for <bdi>{waitingFor}</bdi></p>
      <StudioActionForm action={action}>{fields("withdraw-suggestion")}
        <button type="submit" className={actionButtonClass("quiet")}>Withdraw</button>
      </StudioActionForm>
    </div>}
  </section>;
}
