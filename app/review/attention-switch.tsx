"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { Switch } from "@/app/components/switch";

/** Turns at once; the address and the server's answer stay the source of truth. */
export function AttentionSwitch({ checked, onHref, offHref }: { checked: boolean; onHref: string; offHref: string }) {
  const router = useRouter(), [pending, start] = useTransition(), [shown, show] = useOptimistic(checked);
  return <div aria-busy={pending || undefined} className="w-fit max-w-full">
    <Switch label="Needs attention" checked={shown} onChange={next => start(() => { show(next); router.push(next ? onHref : offHref, { scroll: false }); })} />
    <span role="status" className="sr-only">{pending ? "Updating notifications…" : ""}</span>
  </div>;
}
