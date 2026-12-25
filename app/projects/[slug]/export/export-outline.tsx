"use client";
// Claude (#196): lazy contents outline for the PDF preview. Headings only, no page numbers.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import type { TocEntry } from "@/lib/toc-entries";

export function ExportOutline({ endpoint, settings }: { endpoint: string; settings: string }) {
  const [state, setState] = useState<{ settings: string; entries?: TocEntry[]; truncated?: boolean; error?: string }>();
  async function load(open: boolean) {
    if (!open || state?.settings === settings) return;
    setState({ settings });
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intent: "outline", options: JSON.parse(settings) }) });
      const result = await response.json();
      setState(response.ok ? { settings, entries: result.entries, truncated: result.truncated } : { settings, error: result.error || "The outline could not be built." });
    } catch {
      setState({ settings, error: "The outline did not load. Try again." });
    }
  }
  const shown = state?.settings === settings ? state : undefined;
  return <details onToggle={event => void load(event.currentTarget.open)} className="group rounded-2xl bg-md-surface-container px-3">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">Contents outline<ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180"/></summary>
    {!shown ? null : shown.error ? <div className="pb-3"><StatusNotice tone="error">{shown.error}</StatusNotice></div> : !shown.entries ? <div role="status" aria-label="Loading outline" className="pb-3"><Skeleton className="h-24 w-full"/></div> :
      <ol className="dx-scroll grid max-h-80 gap-1 overflow-y-auto pb-3 text-sm">
        {shown.entries.map(entry => <li key={entry.id} dir={entry.direction} className={entry.depth === 1 ? "font-medium" : "ms-4 text-fg-secondary"}>{entry.label}</li>)}
        {shown.truncated && <li className="text-fg-secondary">Outline shortened.</li>}
      </ol>}
  </details>;
}
