import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

/** What a worded button holds. While it works, a small turning ring covers the words and their space
 * stays, so nothing moves (#332). The button keeps its name; set `aria-busy` on it. */
export function ButtonProgress({ pending, children }: { pending: boolean; children: ReactNode }) {
  return <span className="relative inline-flex min-w-0 items-center justify-center gap-2">
    <span className={`inline-flex min-w-0 items-center justify-center gap-2 ${pending ? "opacity-0" : ""}`}>{children}</span>
    {pending && <span className="absolute inset-0 grid place-items-center"><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /></span>}
  </span>;
}
