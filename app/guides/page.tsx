import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { JsonLd } from "@/app/components/json-ld";
import { guidePath, guides } from "@/lib/guides";
import { breadcrumbsData, publicMetadata } from "@/lib/public-seo";

const description = "Guides to writing Scripture commentary, researching textual traditions and religious history, and turning study notes into printed books.";
export const metadata = publicMetadata("Writing guides | DrashX", description, "/guides");

export default function GuidesPage() {
  return <main className={pageFrame()}>
    <JsonLd value={breadcrumbsData([{ name: "DrashX", path: "/" }, { name: "Writing guides", path: "/guides" }])} />
    <PageHeader title="Writing guides"><p className="max-w-prose leading-7 text-fg-secondary">Writing commentary, textual research, religious history and publishing.</p></PageHeader>
    <ul aria-label="Guides" className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
      {guides.map(guide => <li key={guide.slug}><Link href={guidePath(guide.slug)} className="flex min-w-0 items-center gap-3 rounded-xl p-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="grid min-w-0 flex-1 gap-1"><span className="text-sm text-fg-secondary">{guide.label}</span><span className="font-medium wrap-anywhere">{guide.title}</span><span className="text-sm leading-6 text-fg-secondary">{guide.description}</span></span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" />
      </Link></li>)}
    </ul>
  </main>;
}
