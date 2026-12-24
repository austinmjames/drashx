import type { Metadata } from "next";
import { BookOpen, ChevronRight, LibraryBig, MapPin } from "lucide-react";
import { InformationPageHeading } from "@/app/components/information-page-heading";
import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";

export const metadata: Metadata = {
  title: "Library · DrashX",
  description: "Browse sacred books and research resources in DrashX.",
};

const sections = [
  { title: "Books", href: "/browse", Icon: BookOpen, detail: "Browse texts by religion, collection and book." },
  { title: "Resources", href: "/research/resources", Icon: MapPin, detail: "People and places, maps, timelines, word study and reading tools." },
] as const;

export default function LibraryPage() {
  return <main className="mx-auto flex min-w-0 w-full max-w-3xl flex-1 flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
    <InformationPageHeading title="Library" icon={<LibraryBig/>}/>
    <ul aria-label="Library sections" className="divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
      {sections.map(({title,href,Icon,detail})=><li key={href}>
        <GuardedWorkspaceLink href={href} prefetch={false} aria-label={title} className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/>
          <span className="grid min-w-0 flex-1 gap-0.5"><span className="text-sm font-medium">{title}</span><span className="text-xs text-fg-secondary">{detail}</span></span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
        </GuardedWorkspaceLink>
      </li>)}
    </ul>
  </main>;
}
