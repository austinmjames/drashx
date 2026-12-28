"use client";
import type {ComponentProps} from "react";
import type {LucideIcon} from "lucide-react";

/** One quiet round button on a map: a 32px face in a 44px target. */
export function MapButton({label,Icon,flip=false,className="",...rest}:{label:string;Icon:LucideIcon;/** Mirrored on right-to-left pages. */flip?:boolean;className?:string}&Pick<ComponentProps<"button">,"ref"|"onClick"|"popoverTarget"|"aria-expanded"|"aria-controls">){
 return <button type="button" aria-label={label} title={label} {...rest} className={`group grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring ${className}`}>
  <span className="grid size-8 place-items-center rounded-full bg-surface text-fg-secondary group-hover:bg-md-surface-high"><Icon className={`size-4 ${flip?"rtl:rotate-180":""}`} strokeWidth={1.5} aria-hidden="true"/></span>
 </button>;
}
