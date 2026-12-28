import type { ReactNode } from "react";
import { PageBackLink } from "./page-back-link";

/** The one size for a page title. Reading pages keep their own passage heading. */
export const pageTitleClass = "min-w-0 text-xl font-semibold leading-tight wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring sm:text-2xl";

/** One title row for every page: back, title, a short status, then actions.
 * No title icon and no description; the navigation already shows the icon.
 * Actions move below the title before the title gets too narrow to read.
 * Pass children only for facts a reader must have before acting. */
export function PageHeader({ title, back, status, actions, id, children }: {
  title: ReactNode;
  back?: { href: string; label: string; guarded?: boolean };
  status?: ReactNode;
  actions?: ReactNode;
  id?: string;
  children?: ReactNode;
}) {
  return <header className="grid min-w-0 gap-1">
    <div className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div className={`flex min-w-0 max-w-full flex-[1_1_8rem] items-center gap-1 ${back ? "-ms-3" : ""}`}>
        {back && <PageBackLink href={back.href} label={back.label} guarded={back.guarded} />}
        <h1 id={id} tabIndex={id ? -1 : undefined} dir="auto" className={pageTitleClass}>{title}</h1>
        {status && <span className="ms-2 shrink-0">{status}</span>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-1">{actions}</div>}
    </div>
    {children}
  </header>;
}
