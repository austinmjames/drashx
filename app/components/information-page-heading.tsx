import type { ReactNode } from "react";
import { PageBackLink, pageBackTitleRowClass } from "./page-back-link";

/** Compact common heading for informational pages; document prose stays unchanged. */
export function InformationPageHeading({ title, icon, back, children }: {
  title: string;
  icon: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="grid min-w-0 gap-2 border-b border-border-subtle pb-3">
      <div className={back ? pageBackTitleRowClass : "flex min-h-11 min-w-0 items-center gap-2"}>
        {back && <PageBackLink href={back.href} label={back.label} />}
        <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center text-fg-secondary [&_svg]:size-5">{icon}</span>
        <h1 className="min-w-0 break-words text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">{title}</h1>
      </div>
      {children}
    </header>
  );
}

export const informationLinkClass =
  "inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-md-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
