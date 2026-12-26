import { publicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";
import { PageHeader } from "@/app/components/page-header";
import { semanticIcons } from "@/app/components/semantic-icons";

export const metadata: Metadata = publicMetadata("Library · DrashX", "Browse sacred books and research resources in DrashX.", "/library");

const sections = [
  { title: "Books", href: "/browse", Icon: semanticIcons.books, detail: "Scripture and other texts" },
  { title: "Resources", href: "/research/resources", Icon: semanticIcons.resources, detail: "Word study, maps and reference tools" },
] as const;

/** The Library starts by choosing Books or Resources. */
export default function LibraryPage() {
  return <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
    <PageHeader title="Library"/>
    <ul aria-label="Library sections" className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
      {sections.map(({ title, href, Icon, detail }) => <li key={href}>
        <GuardedWorkspaceLink href={href} prefetch={false} aria-label={title} className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/>
          <span className="grid min-w-0 flex-1 gap-0.5"><span className="text-sm font-medium">{title}</span><span className="text-xs text-fg-secondary">{detail}</span></span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
        </GuardedWorkspaceLink>
      </li>)}
    </ul>
  </main>;
}
