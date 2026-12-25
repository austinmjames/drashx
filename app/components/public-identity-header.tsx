import type { ReactNode } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { actionButtonClass } from "./action-button";

/** The top of a public person or project page: artwork, name, actions and a line of facts, straight on the page. */
export function PublicIdentityHeader({ label, art, title, username, actions, facts }: { label: string; art: ReactNode; title: string; username?: string | null; actions: ReactNode; facts: readonly (readonly [name: string, value: ReactNode])[] }) {
  return <header aria-label={label} className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
    <div className="flex min-w-0 flex-1 basis-48 items-center gap-2 sm:gap-3">{art}<div className="min-w-0">
      <h1 dir="auto" className="text-xl font-semibold wrap-anywhere sm:text-2xl">{title}</h1>
      {username && <p className="text-sm text-fg-secondary wrap-anywhere">@{username}</p>}
      {facts.length > 0 && <dl className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-fg-secondary">
        {facts.map(([name, value]) => <div key={name} className="flex flex-wrap items-baseline gap-1"><dt>{name}</dt><dd className="font-medium tabular-nums text-fg-primary">{value}</dd></div>)}
      </dl>}
    </div></div>
    <div className="ms-auto flex max-w-full flex-wrap items-start justify-end gap-2 empty:hidden">{actions}</div>
  </header>;
}

/** Only for the person, or the project's managers. The page it opens checks again. */
export function PublicEditLink({ href, label }: { href: string; label: string }) {
  return <Link href={href} prefetch={false} aria-label={label} className={actionButtonClass("tonal")}><Pencil className="size-4 shrink-0" aria-hidden="true" />Edit</Link>;
}
