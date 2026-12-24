"use client";
import Link from "next/link";
import { CircleCheck, CircleDashed, Clock3, MessageSquareWarning, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { infoPillClass } from "@/app/components/neutral-pill";
import { StatusNotice } from "@/app/components/status-notice";
import type { ChapterReviews } from "@/lib/project-tools-server";
import { availableReviewActions, type ReviewAction, type ReviewCapability, type ReviewState } from "@/lib/review-transitions";
import { moveChapterReview } from "./actions";

const states: Record<ReviewState, { label: string; Icon: LucideIcon; tone: string }> = {
  draft: { label: "Draft", Icon: CircleDashed, tone: "text-fg-secondary" }, in_review: { label: "In review", Icon: Clock3, tone: "text-status-warning" },
  changes_requested: { label: "Changes requested", Icon: MessageSquareWarning, tone: "text-status-error" }, approved: { label: "Approved", Icon: CircleCheck, tone: "text-status-confirm" },
};
const actions: Record<ReviewAction, { label: string; done: string }> = {
  submit: { label: "Send for review", done: "sent for review" }, withdraw: { label: "Withdraw", done: "back to draft" }, approve: { label: "Approve", done: "approved" },
  "request-changes": { label: "Request changes", done: "needs changes" }, resubmit: { label: "Send again", done: "sent for review" }, reopen: { label: "Reopen", done: "reopened" },
};
export function ApprovalsTool({ project, slug, book, chapters, initial, names }: { project: number; slug: string; book: string; chapters: { id: number; number: number }[]; initial: ChapterReviews; names: Record<string, string> }) {
  const [reviews, setReviews] = useState(new Map(initial.reviews.map(review => [review.chapterId, review])));
  const [pending, setPending] = useState<number | null>(null), [error, setError] = useState<{ chapter: number; text: string } | null>(null);
  const can: ReviewCapability[] = [...(initial.canEdit ? ["edit" as const] : []), ...(initial.canApprove ? ["review" as const, "manage" as const] : [])];
  const approved = chapters.filter(chapter => reviews.get(chapter.id)?.state === "approved").length;
  async function move(chapter: { id: number; number: number }, action: ReviewAction) {
    if (pending !== null) return;
    setPending(chapter.id); setError(null);
    const result = await moveChapterReview(project, chapter.id, action, reviews.get(chapter.id)?.revision ?? 0).catch(() => ({ error: "The status was not saved. Try again." } as { error: string; review?: undefined }));
    setPending(null);
    if (!result.review) { setError({ chapter: chapter.id, text: result.error ?? "The status was not saved. Try again." }); return; }
    const review = result.review;
    setReviews(now => new Map(now).set(chapter.id, review));
    showActionToast(`Chapter ${chapter.number} ${actions[action].done}.`);
  }
  return <section aria-label="Chapter approvals" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    <p role="status" className="text-sm text-fg-secondary">{approved} of {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"} approved. Approval is a record only. It does not lock or publish the text.</p>
    <ul className="min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container">{chapters.map(chapter => {
      const review = reviews.get(chapter.id), state = review?.state ?? "draft", { label, Icon, tone } = states[state], who = review?.updatedBy && names[review.updatedBy];
      return <li key={chapter.id} className="grid min-w-0 gap-2 px-4 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <Link href={`/projects/${encodeURIComponent(slug)}/commentary/${book}/${chapter.number}`} className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">Chapter {chapter.number}</Link>
          <span className={infoPillClass}><Icon aria-hidden="true" className={`size-4 shrink-0 ${tone}`} strokeWidth={1.5} />{label}</span>
          {who && <span className="min-w-0 text-xs text-fg-secondary wrap-anywhere"><bdi>{who}</bdi></span>}
          <span className="ms-auto flex flex-wrap justify-end gap-2">{availableReviewActions(state, can).map(action => <button key={action} type="button" className={actionButtonClass(action === "approve" ? "tonal" : "quiet")} aria-label={`${actions[action].label}, chapter ${chapter.number}`} disabled={pending !== null} aria-busy={pending === chapter.id} onClick={() => void move(chapter, action)}>{actions[action].label}</button>)}</span>
        </div>
        {error?.chapter === chapter.id && <StatusNotice tone="error">{error.text}</StatusNotice>}
      </li>;
    })}</ul>
  </section>;
}
