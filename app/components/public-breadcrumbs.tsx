import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function PublicBreadcrumbs({ trail }: { trail: readonly { name: string; path: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1 text-sm leading-snug text-fg-secondary">
        {trail.map(({name,path},index) => <li key={path} className="inline-flex max-w-full min-w-0 items-center gap-1">
          {index > 0 && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 rtl:rotate-180" />}
          {index === trail.length - 1 ? <span className="wrap-anywhere font-medium text-fg-primary" aria-current="page">{name}</span>
            : <Link href={path} className="inline-flex min-h-11 min-w-11 items-center rounded-md px-1 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">
              <span className="wrap-anywhere">{name}</span>
            </Link>}
        </li>)}
      </ol>
    </nav>
  );
}
