import {neutralControlSurfaceClass} from "./neutral-pill";
import Link from "next/link";
import { Plus, type LucideIcon } from "lucide-react";
import type { ComponentProps, ComponentPropsWithRef } from "react";

export type ActionVariant = "primary" | "tonal" | "quiet" | "outlined";

const common = "inline-flex min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50";
const variants: Record<ActionVariant,string> = {
  primary: "bg-md-primary text-md-on-primary hover:bg-md-primary-hover",
  tonal: `${neutralControlSurfaceClass} hover:bg-md-surface-high`,
  quiet: "text-fg-primary hover:bg-md-surface-high",
  outlined: "border border-border-control bg-surface text-fg-primary hover:bg-md-surface-high",
};

/** One density contract for standard actions; explicit icon-only form is a
 * square 44px target. Layout belongs to the caller, and never alters spacing. */
export function actionButtonClass(variant: ActionVariant = "tonal", iconOnly = false, authentication = false): string {
  return `${common} ${iconOnly ? "size-11 shrink-0 p-0" : `${authentication?"min-h-12":"min-h-11"} px-4 py-1.5 text-center`} ${variants[variant]}`;
}

type AddAppearance = { label: string; icon?: LucideIcon; iconOnly?: boolean; variant?: ActionVariant; className?: string };
function AddContents({label,icon:Icon=Plus,iconOnly=false}:AddAppearance) {
  return <><Icon aria-hidden="true" className={`${iconOnly ? "size-5" : "size-4"} shrink-0`} strokeWidth={1.75}/>{!iconOnly&&<span>{label}</span>}</>;
}
type AddButtonProps = Omit<ComponentPropsWithRef<"button">,"children"|"className"> & AddAppearance;
/** Native button for inline/add/edit state. Defaults to type=button to avoid
 * accidental submission; form callers explicitly opt into type=submit. */
export function AddAction({label,icon,iconOnly=false,variant="tonal",className,type="button",title, ...props}:AddButtonProps) {
  return <button {...props} type={type} title={title??(iconOnly?label:undefined)} aria-label={props["aria-label"]??(iconOnly?label:undefined)} data-add-action={iconOnly?"icon":"label"} className={`${actionButtonClass(variant,iconOnly)}${className?` ${className}`:""}`}><AddContents label={label} icon={icon} iconOnly={iconOnly}/></button>;
}
type AddLinkProps = Omit<ComponentProps<typeof Link>,"children"|"className"> & AddAppearance;
/** Link form for navigation. Keeps Next prefetch and navigation guards intact. */
export function AddActionLink({label,icon,iconOnly=false,variant="tonal",className,title,...props}:AddLinkProps) {
  return <Link {...props} title={title??(iconOnly?label:undefined)} aria-label={props["aria-label"]??(iconOnly?label:undefined)} data-add-action={iconOnly?"icon":"label"} className={`${actionButtonClass(variant,iconOnly)}${className?` ${className}`:""}`}><AddContents label={label} icon={icon} iconOnly={iconOnly}/></Link>;
}
