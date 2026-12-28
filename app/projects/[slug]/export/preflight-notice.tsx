import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { StatusNotice } from "@/app/components/status-notice";
import type { PreflightNotice } from "@/lib/export-problem";

/** One preview finding with the places to fix. Links open in a new tab, so the export settings stay as they are. */
export function ExportNotice({ tone, notice, children }: { tone: "error" | "warning"; notice: PreflightNotice; children?: ReactNode }) {
  return <StatusNotice tone={tone}>{notice.text}
    {!!notice.places?.length && <ul className="flex flex-wrap gap-x-4">
      {notice.places.map(place => <li key={place.label} className="flex min-h-11 min-w-0 items-center">
        {place.href ? <a href={place.href} target="_blank" rel="noopener" className="inline-flex min-h-11 min-w-0 items-center gap-1 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">
          <bdi className="min-w-0 wrap-anywhere">{place.label}</bdi><ExternalLink size={16} strokeWidth={1.5} aria-hidden className="shrink-0"/><span className="sr-only"> (opens in a new tab)</span></a>
          : <bdi className="min-w-0 wrap-anywhere">{place.label}</bdi>}
      </li>)}
      {!!notice.more && <li className="flex min-h-11 items-center text-fg-secondary">and {notice.more} more</li>}
    </ul>}
    {children}
  </StatusNotice>;
}
