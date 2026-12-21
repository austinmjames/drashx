"use client";

import { trackChangeParts, type TrackChange } from "@/lib/suggested-edit";
import { StudioActionForm } from "./studio-editor";
import type { ComponentProps } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";

export type PendingSuggestion = {
  id: number;
  authorId: string;
  proposedText: string;
  currentText: string;
};

export function SuggestedEdits({
  verse,
  entry,
  suggestions,
  canReview,
  actorId,
  action,
}: {
  verse: number;
  entry: number;
  suggestions: PendingSuggestion[];
  canReview: boolean;
  actorId: string;
  action: ComponentProps<typeof StudioActionForm>["action"];
}) {
  if (suggestions.length === 0) return null;
  return (
    <div className="grid gap-2">
      {suggestions.map((suggestion) => {
        const parts = trackChangeParts(suggestion.currentText, suggestion.proposedText);
        return (
          <section key={suggestion.id} className="rounded-2xl bg-md-surface-container px-3 py-2">
            <h3 className="text-sm font-semibold">Suggested edit</h3>
            {parts ? <TrackChanges parts={parts} /> : <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{suggestion.proposedText}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {canReview && (
                <>
                  <SuggestionButton action={action} op="accept-suggestion" verse={verse} entry={entry} suggestion={suggestion.id} label="Accept suggestion" />
                  <SuggestionButton action={action} op="reject-suggestion" verse={verse} entry={entry} suggestion={suggestion.id} label="Reject suggestion" />
                </>
              )}
              {suggestion.authorId === actorId && (
                <SuggestionButton action={action} op="withdraw-suggestion" verse={verse} entry={entry} suggestion={suggestion.id} label="Withdraw suggestion" />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function SuggestionButton({
  action,
  op,
  verse,
  entry,
  suggestion,
  label,
}: {
  action: ComponentProps<typeof StudioActionForm>["action"];
  op: string;
  verse: number;
  entry: number;
  suggestion: number;
  label: string;
}) {
  return (
    <StudioActionForm action={action}>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="verse" value={verse} />
      <input type="hidden" name="entry" value={entry} />
      <input type="hidden" name="suggestion" value={suggestion} />
      <button type="submit" className={accountSecondaryButtonClass}>{label}</button>
    </StudioActionForm>
  );
}

function TrackChanges({ parts }: { parts: TrackChange[] }) {
  return (
    <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
      {parts.map((part, index) => {
        if (part.kind === "delete") {
          return <del key={index} className="text-fg-secondary">{part.text}</del>;
        }
        if (part.kind === "insert") {
          return <ins key={index} className="font-medium underline">{part.text}</ins>;
        }
        return <span key={index}>{part.text}</span>;
      })}
    </p>
  );
}
