"use client";
import Link from "next/link";
import { ChevronDown, CircleCheck, CircleDashed, Clock3, MessageSquareWarning, type LucideIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ButtonProgress } from "@/app/components/button-progress";
import { showActionToast } from "@/app/components/action-toast";
import { infoPillClass } from "@/app/components/neutral-pill";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { projectPassageHref } from "@/lib/project-passage";
import type { ChapterReviews, Review, VerseReviews } from "@/lib/project-tools-server";
import { availableReviewActions, type ReviewAction, type ReviewCapability, type ReviewState } from "@/lib/review-transitions";
import { moveChapterReview, moveVerseReview, verseReviews } from "./actions";

const states: Record<ReviewState, { label: string; Icon: LucideIcon; tone: string }> = {
  draft: { label: "Draft", Icon: CircleDashed, tone: "text-fg-secondary" }, in_review: { label: "In review", Icon: Clock3, tone: "text-status-warning" },
  changes_requested: { label: "Changes requested", Icon: MessageSquareWarning, tone: "text-status-error" }, approved: { label: "Approved", Icon: CircleCheck, tone: "text-status-confirm" },
};
const actions: Record<ReviewAction, { label: string; done: string }> = {
  submit: { label: "Send for review", done: "sent for review" }, withdraw: { label: "Withdraw", done: "back to draft" }, approve: { label: "Approve", done: "approved" },
  "request-changes": { label: "Request changes", done: "needs changes" }, resubmit: { label: "Send again", done: "sent for review" }, reopen: { label: "Reopen", done: "reopened" },
};
const capabilities = (access: { canEdit: boolean; canApprove: boolean }): ReviewCapability[] => [...(access.canEdit ? ["edit" as const] : []), ...(access.canApprove ? ["review" as const, "manage" as const] : [])];
const notSaved = "The status was not saved. Try again.";
const linkClass = "inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring";

/** One chapter or verse with its status and the steps this person may take. */
function ReviewRow({ name, href, initial, can, names, move, onMoved, children }: { name: string; href: string; initial?: Review; can: ReviewCapability[]; names: Record<string, string>; move: (action: ReviewAction, revision: number) => Promise<{ review?: Review; error?: string }>; onMoved?: (review: Review) => void; children?: ReactNode }) {
  const [review, setReview] = useState(initial), [pending, setPending] = useState<ReviewAction | null>(null), [error, setError] = useState("");
  const state = review?.state ?? "draft", { label, Icon, tone } = states[state], who = review?.updatedBy && names[review.updatedBy];
  async function run(action: ReviewAction) {
    if (pending) return;
    setPending(action); setError("");
    const result = await move(action, review?.revision ?? 0).catch(() => ({ error: notSaved, review: undefined }));
    setPending(null);
    if (!result.review) { setError(result.error ?? notSaved); return; }
    setReview(result.review); onMoved?.(result.review);
    showActionToast(`${name} ${actions[action].done}.`);
  }
  return <>
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <Link href={href} className={linkClass}>{name}</Link>
      <span className={infoPillClass}><Icon aria-hidden="true" className={`size-4 shrink-0 ${tone}`} />{label}</span>
      {who && <span className="min-w-0 text-xs text-fg-secondary wrap-anywhere"><bdi>{who}</bdi></span>}
      <span className="ms-auto flex flex-wrap justify-end gap-2">
        {availableReviewActions(state, can).map(action => <button key={action} type="button" className={actionButtonClass(action === "approve" ? "tonal" : "quiet")} aria-label={`${actions[action].label}, ${name.toLowerCase()}`} disabled={pending !== null} aria-busy={pending === action || undefined} onClick={() => void run(action)}><ButtonProgress pending={pending === action}>{actions[action].label}</ButtonProgress></button>)}
        <span role="status" className="sr-only">{pending ? `Saving ${name.toLowerCase()}…` : ""}</span>
        {children}
      </span>
    </div>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </>;
}

type Place = { project: number; names: Record<string, string> };
function ChapterRow({ project, names, chapter, slug, book, initial, can, onMoved }: Place & { chapter: { id: number; number: number }; slug: string; book: string; initial?: Review; can: ReviewCapability[]; onMoved: (review: Review) => void }) {
  const id = useId(), name = `Chapter ${chapter.number}`;
  const [open, setOpen] = useState(false), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [list, setList] = useState<VerseReviews | null>(null);
  async function load() {
    setLoading(true); setFailed(false);
    const loaded = await verseReviews(project, chapter.id).catch(() => null);
    setLoading(false); setList(loaded); setFailed(!loaded);
  }
  return <li className="grid min-w-0 gap-2 px-4 py-2">
    <ReviewRow name={name} href={projectPassageHref(slug, book, chapter.number)} initial={initial} can={can} names={names} onMoved={onMoved} move={(action, revision) => moveChapterReview(project, chapter.id, action, revision)}>
      <button type="button" className={actionButtonClass("quiet")} aria-expanded={open} aria-controls={id} aria-label={`Verses in ${name.toLowerCase()}`} onClick={() => { setOpen(!open); if (!open && !loading) void load(); }}>
        Verses<ChevronDown aria-hidden="true" className={`size-4 ${open ? "rotate-180" : ""}`} /></button>
    </ReviewRow>
    <div id={id} hidden={!open}>
      {failed ? <StatusNotice tone="error" retry={() => void load()} retrying={loading}>The verses could not be loaded.</StatusNotice> :
        !list ? loading && <Skeleton className="h-32 w-full" /> :
        <ul aria-label={`Verses in ${name.toLowerCase()}`} className="dx-scroll max-h-[60dvh] min-w-0 divide-y divide-border-subtle overflow-y-auto rounded-xl bg-md-surface px-3">{list.verses.map(verse =>
          <li key={verse.id} className="grid min-w-0 gap-2 py-1"><ReviewRow name={`Verse ${verse.label}`} href={projectPassageHref(slug, book, chapter.number, parseInt(verse.label, 10))} initial={list.reviews.find(review => review.verseId === verse.id)} can={capabilities(list)} names={names}
            move={(action, revision) => moveVerseReview(project, verse.id, action, revision)} /></li>)}</ul>}
    </div>
  </li>;
}

export function ApprovalsTool({ project, slug, book, chapters, initial, names }: { project: number; slug: string; book: string; chapters: { id: number; number: number }[]; initial: ChapterReviews; names: Record<string, string> }) {
  const [approvedIds, setApprovedIds] = useState(new Set(initial.reviews.filter(review => review.state === "approved").map(review => review.chapterId)));
  const approved = chapters.filter(chapter => approvedIds.has(chapter.id)).length, can = capabilities(initial);
  return <section aria-label="Approvals" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    <p role="status" className="text-sm text-fg-secondary">{approved} of {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"} approved. Approval is a record only. It does not lock or publish the text.</p>
    <ul className="min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container">{chapters.map(chapter =>
      <ChapterRow key={chapter.id} project={project} names={names} chapter={chapter} slug={slug} book={book} can={can}
        initial={initial.reviews.find(review => review.chapterId === chapter.id)}
        onMoved={review => setApprovedIds(now => { const next = new Set(now); if (review.state === "approved") next.add(chapter.id); else next.delete(chapter.id); return next; })} />)}</ul>
  </section>;
}
