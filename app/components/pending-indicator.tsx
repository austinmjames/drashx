"use client";

import {neutralPillSurfaceClass} from "./neutral-pill";
import { LoaderCircle } from "lucide-react";

/** Compact, non-interactive feedback without an invented progress percentage.
 * The live region remains mounted, and the owner chooses a non-shifting placement. */
export function PendingIndicator({active,label,className=""}:{active:boolean;label:string;className?:string}){
  return <span role="status" aria-live="polite" aria-atomic="true" className={className}>
    {active&&<span className={`inline-flex min-h-8 items-center gap-2 whitespace-nowrap px-3 py-1 text-xs font-medium shadow-sm ${neutralPillSurfaceClass}`}><LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 motion-safe:animate-spin"/>{label}</span>}
  </span>;
}
