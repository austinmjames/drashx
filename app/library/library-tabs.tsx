import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";
import { semanticIcons } from "@/app/components/semantic-icons";

const tabs = [
  { id: "books", title: "Books", href: "/browse", Icon: semanticIcons.books },
  { id: "resources", title: "Resources", href: "/research/resources", Icon: semanticIcons.resources },
] as const;

/** Books and Resources side by side at the top of the Library, so neither needs a landing page first. */
export function LibraryTabs({ current }: { current: (typeof tabs)[number]["id"] }) {
  return <nav aria-label="Library sections" className="flex w-full gap-1 rounded-full bg-md-surface-container p-1 sm:w-fit">
    {tabs.map(({ id, title, href, Icon }) => <GuardedWorkspaceLink key={id} href={href} prefetch={false} aria-current={id === current ? "page" : undefined}
      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-[current=page]:bg-md-secondary-container aria-[current=page]:text-md-on-secondary-container">
      <Icon aria-hidden="true" className="size-4 shrink-0" />{title}
    </GuardedWorkspaceLink>)}
  </nav>;
}
