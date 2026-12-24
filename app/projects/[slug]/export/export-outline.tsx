"use client";
// Claude (#196): lazy contents outline for the PDF preview. Headings only, no page numbers.
import { useState } from "react";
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
  return <details onToggle={event => void load(event.currentTarget.open)} className="rounded-xl border border-border-control p-3">
    <summary className="cursor-pointer font-medium">Contents outline</summary>
    {!shown ? null : shown.error ? <p role="status" className="mt-2">{shown.error}</p> : !shown.entries ? <p role="status" className="mt-2 text-fg-secondary">Loading outline.</p> :
      <ol className="mt-2 grid gap-1">
        {shown.entries.map(entry => <li key={entry.id} dir={entry.direction} className={entry.depth === 1 ? "font-medium" : "ms-4 text-fg-secondary"}>{entry.label}</li>)}
        {shown.truncated && <li className="text-fg-secondary">Outline shortened.</li>}
      </ol>}
  </details>;
}
