import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import { AnalyticsPreferences } from "@/app/components/analytics-preferences";
import { LEGAL_DOCUMENTS } from "@/lib/legal";

// Link to the authoritative published pages rather than duplicating the
// bundled text here; the privacy publication can have a newer live version.
export function LegalSettings({analytics=false,analyticsVerified=false}:{analytics?:boolean;analyticsVerified?:boolean}={}) {
  return <ul className="divide-y divide-border-subtle">
    {LEGAL_DOCUMENTS.map(document=><li key={document.slug}>
      <Link href={`/legal/${document.slug}`} className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <FileText aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="flex-1">{document.title}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </Link>
    </li>)}
    {analytics&&<li><AnalyticsPreferences row verified={analyticsVerified}/></li>}
  </ul>;
}
