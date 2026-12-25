import Link from "next/link";
import { Plus, type LucideIcon } from "lucide-react";
import type { ComponentProps, ComponentPropsWithRef } from "react";

export type ActionVariant = "primary" | "tonal" | "quiet" | "outlined";

// The box is the 44px target; the smaller visible pill is drawn by ::before, so nearby layout never changes.
const common = "relative isolate inline-flex min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium before:absolute before:-z-10 before:rounded-full before:content-[''] focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:outline-offset-2 focus-visible:before:outline-focus-ring disabled:cursor-not-allowed aria-disabled:cursor-default disabled:text-fg-secondary aria-disabled:text-fg-secondary forced-colors:before:border";
const variants: Record<ActionVariant,string> = {
  primary: "before:bg-md-primary text-md-on-primary hover:before:bg-md-primary-hover disabled:before:bg-md-secondary-container aria-disabled:before:bg-md-secondary-container disabled:hover:before:bg-md-secondary-container aria-disabled:hover:before:bg-md-secondary-container",
  tonal: "before:border before:border-border-subtle before:bg-md-dialog text-fg-primary hover:before:bg-md-surface-high active:before:bg-md-secondary-container disabled:hover:before:bg-md-dialog aria-disabled:hover:before:bg-md-dialog disabled:active:before:bg-md-dialog aria-disabled:active:before:bg-md-dialog",
  quiet: "text-fg-primary hover:before:bg-md-surface-high active:before:bg-md-secondary-container disabled:hover:before:bg-transparent aria-disabled:hover:before:bg-transparent disabled:active:before:bg-transparent aria-disabled:active:before:bg-transparent",
  outlined: "before:border before:border-border-control before:bg-surface text-fg-primary hover:before:bg-md-surface-high active:before:bg-md-secondary-container disabled:hover:before:bg-surface aria-disabled:hover:before:bg-surface disabled:active:before:bg-surface aria-disabled:active:before:bg-surface",
};

/** One density contract for standard actions: a 36px pill inside a 44px target. The icon-only form is
 * round. Full-screen sign-in forms draw the full 48px. Layout belongs to the caller, and never alters spacing. */
export function actionButtonClass(variant: ActionVariant = "tonal", iconOnly = false, authentication = false): string {
  return `${common} ${iconOnly ? "size-11 shrink-0 p-0 before:inset-1" : `${authentication?"min-h-12 before:inset-0":"min-h-11 before:inset-x-0 before:inset-y-1"} px-4 py-1.5 text-center`} ${variants[variant]}`;
}

type AddAppearance = { label: string; icon?: LucideIcon; iconOnly?: boolean; variant?: ActionVariant; className?: string };
function AddContents({label,icon:Icon=Plus,iconOnly=false}:AddAppearance) {
  return <><Icon aria-hidden="true" className={`${iconOnly ? "size-5" : "size-4"} shrink-0`}/>{!iconOnly&&<span>{label}</span>}</>;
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
