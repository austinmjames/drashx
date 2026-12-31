import {actionButtonClass} from "./action-button";

export const accountControlClass =
  "min-h-11 w-full rounded-3xl border border-border-control bg-surface px-4 py-2 text-base text-fg-primary caret-fg-primary focus-visible:border-focus-ring focus-visible:outline-1 focus-visible:outline-focus-ring focus-visible:outline-offset-0 aria-invalid:border-status-error disabled:bg-md-surface-container disabled:text-fg-secondary disabled:cursor-not-allowed";

export const accountButtonClass = actionButtonClass("primary");

export const accountSecondaryButtonClass = actionButtonClass("tonal");
// Full-screen authentication forms retain the slightly taller input-matched CTA.
export const authenticationButtonClass = actionButtonClass("primary", false, true);

/** Initials stand in for an avatar. This release does not collect a picture. */
export function ProfileInitials({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-8 items-center justify-center rounded-full bg-fg-primary/10 font-medium text-[11px] leading-none text-fg-primary"
    >
      {initials}
    </span>
  );
}
