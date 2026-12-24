/** Shared quiet utility surface. Blue is reserved for primary actions and
 * meaningful active/selected states, not passive labels or secondary chrome. */
export const neutralControlSurfaceClass = "border border-border-subtle bg-md-dialog text-fg-primary shadow-sm forced-colors:border-2";
export const neutralPillSurfaceClass = `rounded-full ${neutralControlSurfaceClass}`;
export const infoPillClass = `inline-flex min-h-7 max-w-full items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium ${neutralPillSurfaceClass}`;
