import type { ReactNode } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { actionButtonClass } from "./action-button";

/** The top of a public person or project page: large artwork, then the name, one line about them, short facts and
 * actions, straight on the page. Anything longer belongs below. Pass only what is already public. */
export function PublicIdentityHeader({ label, art, title, username, badges, summary, actions, facts }: { label: string; art: ReactNode; title: string; username?: string | null; badges?: ReactNode; summary?: string | null; actions: ReactNode; facts: readonly (readonly [name: string, value: ReactNode])[] }) {
  return <header aria-label={label} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
    <div className="flex min-w-0 flex-1 basis-60 items-start gap-3 sm:gap-4">{art}<div className="min-w-0 self-center">
      <h1 dir="auto" className="text-xl font-semibold wrap-anywhere sm:text-2xl">{title}</h1>
      {username && <p className="text-sm text-fg-secondary wrap-anywhere">@{username}</p>}
      {badges}
      {summary && <p dir="auto" className="mt-1 text-sm wrap-anywhere">{summary}</p>}
      {facts.length > 0 && <dl className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-fg-secondary">
        {facts.map(([name, value]) => <div key={name} className="flex flex-wrap items-baseline gap-1"><dt>{name}</dt><dd className="font-medium tabular-nums text-fg-primary">{value}</dd></div>)}
      </dl>}
    </div></div>
    <div className="ms-auto flex max-w-full flex-wrap items-start justify-end gap-1 empty:hidden">{actions}</div>
  </header>;
}

/** Only for the person, or the project's managers. The page it opens checks again. */
export function PublicEditLink({ href, label }: { href: string; label: string }) {
  return <Link href={href} prefetch={false} aria-label={label} className={actionButtonClass("tonal")}><Pencil className="size-4 shrink-0" aria-hidden="true" />Edit</Link>;
}
