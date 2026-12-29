"use client";
import { EmptyState } from "@/app/components/empty-state";
import { ButtonProgress } from "@/app/components/button-progress";
import Link from "next/link";
import { ChevronDown, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import type { RevisionItem } from "@/lib/project-tools-server";
import type { RevisionChanges } from "@/lib/revision-changes";
import { compareRevision, earlierRevisions, restoreRevision } from "./actions";
import { WordingComparison } from "./wording-comparison";

// Matches the page size of `list_project_revisions`.
const PAGE = 30, kinds = { commentary: "Commentary", translation: "Translation", article: "Article" } as const;
type Names = Record<string, string>;
const placeOf = ({ reference }: RevisionItem) => reference && `${reference.title} ${reference.chapter}${reference.verse ? `:${reference.verse}` : ""}`;
const nameOf = (item: RevisionItem) => item.kind === "article" ? item.title || "Untitled article" : placeOf(item) ?? "Commentary";

export function HistoryTool({ project, slug, chapter = null, initial, names }: { project: number; slug: string; /** Only this chapter, by its stored id. */ chapter?: number | null; initial: RevisionItem[]; names: Names }) {
  const router = useRouter();
  // A refresh after restoring brings a new first page. Older pages stay as loaded.
  const [older, setOlder] = useState<RevisionItem[]>([]), [more, setMore] = useState(initial.length === PAGE);
  const [loading, setLoading] = useState(false), [error, setError] = useState<string | null>(null);
  // Every restore changes what the other versions are compared with.
  const [restored, setRestored] = useState(0);
  const { confirm, confirmationDialog } = useActionConfirmation();
  const items = [...initial, ...older.filter(item => !initial.some(first => first.id === item.id))];
  async function loadMore() {
    setLoading(true); setError(null);
    const result = await earlierRevisions(project, items.at(-1)!.id, chapter).catch(() => ({ error: "Earlier changes could not be loaded." } as { error: string; items?: undefined }));
    setLoading(false);
    if (!result.items) { setError(result.error ?? "Earlier changes could not be loaded."); return; }
    setOlder([...older, ...result.items]); setMore(result.items.length === PAGE);
  }
  if (!items.length) return <EmptyState>{chapter === null ? "No earlier versions yet." : "No earlier versions in this chapter."}</EmptyState>;
  return <section aria-label="Earlier versions" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    {confirmationDialog}
    <p className="text-sm text-fg-secondary">Keeps the last 20 versions of each entry, or 10 of an article.</p>
    <ul className="min-w-0 divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">{items.map(item =>
      <Version key={`${item.id}/${restored}`} item={item} project={project} slug={slug} names={names} inChapter={chapter !== null}
        confirm={() => confirm({ title: "Restore this version?", description: `${kinds[item.kind]}: ${nameOf(item)} goes back to this wording. The current wording stays in version history.`, action: "Restore version" })}
        onRestored={() => { setRestored(count => count + 1); showActionToast("Version restored."); router.refresh(); }} />)}</ul>
    {error && <StatusNotice tone="error" retry={() => void loadMore()}>{error}</StatusNotice>}
    {more && !error && <button type="button" className={`${actionButtonClass("tonal")} w-fit`} disabled={loading} aria-busy={loading} onClick={() => void loadMore()}><ButtonProgress pending={loading}>Show earlier versions</ButtonProgress></button>}
  </section>;
}

type Loaded = { changes: RevisionChanges; seen: string };
function Version({ item, project, slug, names, inChapter, confirm, onRestored }: { item: RevisionItem; project: number; slug: string; names: Names; inChapter: boolean; confirm: () => Promise<boolean>; onRestored: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null), [failure, setFailure] = useState<{ text: string; reload: boolean } | null>(null), [pending, setPending] = useState(false);
  const alive = useRef(true), busy = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // A name is missing when someone has left the project, or when no names could be read at all.
  const who = item.replacedBy && (names[item.replacedBy] ?? (Object.keys(names).length ? "a former member" : null));
  async function compare() {
    if (busy.current) return;
    busy.current = true; setLoaded(null); setFailure(null);
    const result = await compareRevision(project, item.id).catch(() => ({ error: "This version could not be loaded." } as Awaited<ReturnType<typeof compareRevision>>));
    busy.current = false;
    if (!alive.current) return;
    if (result.changes && result.seen) setLoaded({ changes: result.changes, seen: result.seen });
    else setFailure({ text: result.error ?? "This version could not be loaded.", reload: true });
  }
  async function restore() {
    if (!loaded || !await confirm()) return;
    setPending(true); setFailure(null);
    const result = await restoreRevision(project, slug, item.id, loaded.seen).catch(() => ({ error: "This version was not restored. Check your connection and try again.", changed: true }));
    if (!alive.current) return;
    setPending(false);
    if (result.error) setFailure({ text: result.error, reload: Boolean(result.changed) });
    else onRestored();
  }
  const same = loaded && !loaded.changes.changes.length && !loaded.changes.formatting;
  const label = inChapter && item.reference?.verse ? `Verse ${item.reference.verse}` : nameOf(item);
  return <li><details className="group min-w-0" onToggle={event => { if (event.currentTarget.open && !loaded && !failure) void compare(); }}>
    <summary className="flex min-h-14 min-w-0 cursor-pointer list-none items-center gap-3 px-4 py-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 flex-1 wrap-anywhere"><span className="block font-medium"><bdi>{label}</bdi></span>
        <span className="block text-sm text-fg-secondary">{kinds[item.kind]}, changed <time dateTime={item.replacedAt} suppressHydrationWarning>{new Date(item.replacedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}</time>{who && <> by <bdi>{who}</bdi></>}</span></span>
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
    </summary>
    <div className="grid min-w-0 gap-3 border-t border-border-subtle bg-canvas p-4">
      <h2 className="text-sm font-medium">What changed since this version</h2>
      {!loaded && !failure && <div role="status" aria-label="Loading this version"><Skeleton className="h-12 w-full rounded-xl" /></div>}
      {loaded && (same ? <p className="text-sm text-fg-secondary">This matches the current wording.</p> : <>
        {loaded.changes.changes.map((change, _, all) => <div key={change.label} className="grid min-w-0 gap-1">{(all.length > 1 || change.label !== "Text") && <h3 className="text-sm text-fg-secondary">{change.label}</h3>}<WordingComparison before={change.before} after={change.after} /></div>)}
        {!loaded.changes.changes.length && <p className="text-sm text-fg-secondary">Only the formatting or settings changed.</p>}
      </>)}
      {failure && <StatusNotice tone="error" {...(failure.reload ? { retry: () => void compare() } : {})}>{failure.text}</StatusNotice>}
      {loaded && !same && !item.canRestore && <p className="text-sm text-fg-secondary">{item.kind === "commentary" ? "Only its author or a project admin can restore this." : "You can’t edit this, so you can’t restore it."}</p>}
      <div className="flex flex-wrap gap-2">
        {item.canRestore && loaded && !same && !failure?.reload && <button type="button" className={actionButtonClass("tonal")} disabled={pending} aria-busy={pending} onClick={() => void restore()}><ButtonProgress pending={pending}><RotateCcw aria-hidden="true" className="size-4" />Restore version</ButtonProgress></button>}
        {item.reference && !inChapter && <Link className={actionButtonClass("quiet")} href={`/projects/${encodeURIComponent(slug)}/commentary/${item.reference.slug}/${item.reference.chapter}`}>Open chapter</Link>}
      </div>
    </div>
  </details></li>;
}
