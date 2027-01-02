import { Check, X } from "lucide-react";
import { StatusNotice } from "@/app/components/status-notice";
import { actionButtonClass } from "@/app/components/action-button";
import type { CommentarySuggestion } from "@/lib/commentary-suggestions";
import { WordingComparison } from "../../../tools/wording-comparison";
import { StudioActionForm, type StudioAction } from "./studio-action-form";

/** Proposed wording under the note it is for (#154): what would change, and the choice for whoever owns the note. */
export function SuggestionCard({ suggestion, verse, action, mine, from, waitingFor }: { suggestion: CommentarySuggestion; verse: number; action: StudioAction; mine: boolean; from: string; waitingFor: string }) {
  const { reply, entry, changes, formatting, outdated, canDecide, seen } = suggestion;
  const fields = (op: string) => <>
    <input type="hidden" name="op" value={op} /><input type="hidden" name="verse" value={verse} />
    <input type="hidden" name="entry" value={entry} /><input type="hidden" name="reply" value={reply} />
  </>;
  return <section data-suggested-edit={reply} aria-label={`Suggested edit from ${from}`} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 text-sm">
    <h4 className="font-semibold">Suggested edit <span className="font-normal text-fg-secondary-elevated">· <bdi>{from}</bdi></span></h4>
    {changes.map(change => <div key={change.label} className="grid min-w-0 gap-1">
      {(changes.length > 1 || change.label !== "Text") && <h5 className="text-xs font-medium text-fg-secondary-elevated">{change.label}</h5>}
      <WordingComparison before={change.before} after={change.after} />
    </div>)}
    {formatting && <p className="text-fg-secondary-elevated">{changes.length ? "Formatting or the passage it covers changes too." : "Only the formatting or the passage it covers changes."}</p>}
    {outdated && <StatusNotice tone="warning">The commentary changed after this was suggested, so it cannot be accepted.</StatusNotice>}
    {canDecide ? <div className="flex flex-wrap items-start justify-end gap-2">
      <StudioActionForm action={action}>{fields("decline-suggestion")}
        <button type="submit" className={actionButtonClass("quiet")}><X aria-hidden="true" className="size-4" /> Decline</button>
      </StudioActionForm>
      {!outdated && <StudioActionForm action={action}>{fields("accept-suggestion")}<input type="hidden" name="seen" value={seen} />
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
