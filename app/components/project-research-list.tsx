import Link from "next/link";
import { CalendarDays, ChevronRight, Map, Wrench } from "lucide-react";

export function ProjectResearchList({ slug, title, maps, timelines, tools = false }: { slug: string; title?: string; maps: boolean; timelines: boolean; tools?: boolean }) {
  const links = [
    ...(maps ? [{ name: "Project maps", path: "maps", Icon: Map }] : []),
    ...(timelines ? [{ name: "Project timelines", path: "timelines", Icon: CalendarDays }] : []),
    ...(tools ? [{ name: "Project tools", path: "tools", Icon: Wrench }] : []),
  ];
  if (!links.length) return null;
  return <section aria-label="Project research" className="grid min-w-0 gap-2">
    <h2 className={title ? "text-sm font-medium text-fg-secondary" : "sr-only"}>Project research{title ? <> · <bdi>{title}</bdi></> : null}</h2>
    <ul className="min-w-0 divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
      {links.map(({ name, path, Icon }) => <li key={path}><Link href={`/projects/${encodeURIComponent(slug)}/${path}`} prefetch={false} className="flex min-h-12 min-w-0 items-center gap-3 px-4 py-3 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Icon className="size-5 shrink-0 text-fg-secondary" aria-hidden="true" /><span className="min-w-0 flex-1 font-medium">{name}</span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true" /></Link></li>)}
    </ul>
  </section>;
}
