import Link from "next/link";
import { Gem } from "lucide-react";
import type { ReactNode } from "react";
import { actionButtonClass } from "./action-button";

/** Shown in place of a Pro feature: one sentence on what Pro adds, and the way to it. */
export function ProOnly({ children }: { children: ReactNode }) {
  return <section className="grid justify-items-start gap-3 rounded-2xl bg-md-surface-container p-4">
    <p className="text-sm">{children}</p>
    <Link href="/pricing" className={actionButtonClass("primary")}><Gem className="size-4" aria-hidden="true" />See Pro</Link>
  </section>;
}
