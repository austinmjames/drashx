import type { ReactNode } from "react";
import { PageHeader } from "./page-header";

/** Heading for informational pages: the shared page header with optional facts below. */
export function InformationPageHeading({ title, back, children }: {
  title: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return <PageHeader title={title} back={back}>{children}</PageHeader>;
}

export const informationLinkClass =
  "inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-md-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
