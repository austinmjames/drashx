import Link from "next/link";
import { ChevronRight, FileText, UserX } from "lucide-react";
import { AnalyticsPreferences } from "@/app/components/analytics-preferences";
import { LEGAL_DOCUMENTS } from "@/lib/legal";

const rowClass="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";

// Link to the authoritative published pages rather than duplicating the
// bundled text here; the privacy publication can have a newer live version.
export function LegalSettings({analytics=false,analyticsVerified=false}:{analytics?:boolean;analyticsVerified?:boolean}={}) {
  return <ul className="divide-y divide-border-subtle">
    {LEGAL_DOCUMENTS.map(document=><li key={document.slug}>
      <Link href={`/legal/${document.slug}`} className={rowClass}>
        <FileText aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="flex-1">{document.title}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </Link>
    </li>)}
    <li><Link href="/help/data-deletion" className={rowClass}>
      <UserX aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="flex-1">Request account deletion</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
    </Link></li>
    {analytics&&<li><AnalyticsPreferences row verified={analyticsVerified}/></li>}
  </ul>;
}
