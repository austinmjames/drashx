"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import Link from "next/link";
import { ChevronDown, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import type { RevisionItem } from "@/lib/project-tools-server";
import { earlierRevisions, restoreRevision } from "./actions";
import { WordingComparison } from "./wording-comparison";

const PAGE = 30, kinds = { commentary: "Commentary", translation: "Translation", article: "Article" } as const;
export function HistoryTool({ project, slug, initial, names }: { project: number; slug: string; initial: RevisionItem[]; names: Record<string, string> }) {
  const router = useRouter();
  // A refresh after restoring brings a new first page. Older pages stay as loaded.
  const [older, setOlder] = useState<RevisionItem[]>([]), [more, setMore] = useState(initial.length === PAGE);
  const [pending, setPending] = useState<"more" | number | null>(null), [error, setError] = useState<{ at: "more" | number; text: string } | null>(null);
  const { confirm, confirmationDialog } = useActionConfirmation();
  const items = [...initial, ...older.filter(item => !initial.some(first => first.id === item.id))];
  const nameOf = (item: RevisionItem) => item.reference ? `${item.reference.title} ${item.reference.chapter}:${item.reference.verse}` : item.title || "Article";
  async function loadMore() {
    setPending("more"); setError(null);
    const result = await earlierRevisions(project, items.at(-1)!.id).catch(() => ({ error: "Earlier changes could not be loaded." } as { error: string; items?: undefined }));
    setPending(null);
    if (!result.items) { setError({ at: "more", text: result.error ?? "Earlier changes could not be loaded." }); return; }
    setOlder([...older, ...result.items]); setMore(result.items.length === PAGE);
  }
  async function restore(item: RevisionItem) {
    if (!await confirm({ title: "Restore this version?", description: `${kinds[item.kind]} on ${nameOf(item)} goes back to this wording. The current wording stays in version history.`, action: "Restore version" })) return;
    setPending(item.id); setError(null);
    const result = await restoreRevision(project, slug, item.id).catch(() => ({ error: "This version was not restored. Nothing was changed." } as { error?: string }));
    setPending(null);
    if (result.error) { setError({ at: item.id, text: result.error }); return; }
    showActionToast("Version restored."); router.refresh();
  }
  if (!items.length) return <p className="rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">No earlier versions yet. When someone edits saved commentary, translations or articles, the earlier wording appears here.</p>;
  return <section aria-label="Earlier versions" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    {confirmationDialog}
    <p className="text-sm text-fg-secondary">Keeps the last 20 versions of each entry, or 10 for an article. Edits by one person within 10 minutes count as one version.</p>
    <ul className="min-w-0 divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">{items.map(item => {
      const who = item.replacedBy && names[item.replacedBy];
      return <li key={item.id}><details className="group min-w-0">
        <summary className="flex min-h-14 min-w-0 cursor-pointer list-none items-center gap-3 px-4 py-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 wrap-anywhere"><span className="block font-medium"><bdi>{nameOf(item)}</bdi></span>
            <span className="block text-sm text-fg-secondary">{kinds[item.kind]}, changed <time dateTime={item.replacedAt} suppressHydrationWarning>{new Date(item.replacedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}</time>{who && <> by <bdi>{who}</bdi></>}</span></span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
        </summary>
        <div className="grid min-w-0 gap-3 border-t border-border-subtle bg-canvas p-4">
          <div className="grid gap-1"><h2 className="text-sm font-medium">What changed since this version</h2><WordingComparison before={item.before} after={item.after} /></div>
          {error?.at === item.id && <StatusNotice tone="error">{error.text}</StatusNotice>}
          <div className="flex flex-wrap gap-2"><button type="button" className={actionButtonClass("tonal")} disabled={pending !== null} aria-busy={pending === item.id} onClick={() => void restore(item)}><ButtonProgress pending={pending === item.id}><RotateCcw aria-hidden="true" className="size-4" />Restore version</ButtonProgress></button>
            {item.reference && <Link className={actionButtonClass("quiet")} href={`/projects/${encodeURIComponent(slug)}/commentary/${item.reference.slug}/${item.reference.chapter}`}>Open chapter</Link>}</div>
        </div>
      </details></li>;
    })}</ul>
    {error?.at === "more" && <StatusNotice tone="error" retry={() => void loadMore()}>{error.text}</StatusNotice>}
    {more && error?.at !== "more" && <button type="button" className={`${actionButtonClass("tonal")} w-fit`} disabled={pending !== null} aria-busy={pending === "more"} onClick={() => void loadMore()}><ButtonProgress pending={pending === "more"}>Show earlier versions</ButtonProgress></button>}
  </section>;
}
