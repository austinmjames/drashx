import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import Link from "next/link";
import { ChevronRight, WifiOff } from "lucide-react";
import { Suspense } from "react";
import { ProjectLoading } from "@/app/components/project-loading";
import { offlineEditsEnabled } from "@/lib/offline-edits-feature";
import { PROJECT_TOOLS } from "@/lib/project-tools";
import { toolIcons } from "./tool-icons";
import { requireProjectTools } from "./access";

export const metadata = { title: "Project tools · DrashX", robots: { index: false, follow: false } };
type Props = { params: Promise<{ slug: string }> };
export default function Page({ params }: Props) {
  return <Suspense fallback={<ProjectLoading view="detail" />}><Tools params={params} /></Suspense>;
}
async function Tools({ params }: Props) {
  const { slug } = await params, { canEdit } = await requireProjectTools(slug), base = `/projects/${encodeURIComponent(slug)}`;
  return <main className={pageFrame()}>
    <PageHeader title="Project tools" back={{href:base,label:"Back to project"}}/>
    <ul className="min-w-0 divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
      {PROJECT_TOOLS.filter(tool => tool.key !== "history" || canEdit).map(tool => { const Icon = toolIcons[tool.key]; return <li key={tool.key}>
        <Link href={`${base}/tools/${tool.key}`} className="flex min-h-14 min-w-0 items-center gap-3 px-4 py-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring">
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          <span className="min-w-0 flex-1"><span className="block font-medium">{tool.name}</span><span className="block text-sm text-fg-secondary">{tool.description}</span></span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg-secondary rtl:-scale-x-100" />
        </Link>
      </li>; })}
      {offlineEditsEnabled() && <li><Link href={`${base}/tools/offline`} prefetch={false} className="flex min-h-14 min-w-0 items-center gap-3 px-4 py-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring">
        <WifiOff aria-hidden="true" className="size-5 shrink-0" />
        <span className="min-w-0 flex-1"><span className="block font-medium">Offline edits</span><span className="block text-sm text-fg-secondary">Keep writing on this device without a connection.</span></span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg-secondary rtl:-scale-x-100" />
      </Link></li>}
    </ul>
  </main>;
}
