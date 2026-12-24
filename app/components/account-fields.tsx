import {actionButtonClass} from "./action-button";

export const accountControlClass =
  "min-h-12 w-full rounded-lg border border-border-control bg-surface px-4 text-base text-fg-primary focus-visible:border-md-primary focus-visible:outline-2 focus-visible:outline-md-primary";

export const accountButtonClass = actionButtonClass("primary");

export const accountSecondaryButtonClass = actionButtonClass("tonal");
// Full-screen authentication forms retain the slightly taller input-matched CTA.
export const authenticationButtonClass = actionButtonClass("primary", false, true);

/** Initials stand in for an avatar. This release does not collect a picture. */
export function ProfileInitials({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-8 items-center justify-center rounded-full bg-md-primary-container font-medium text-[11px] leading-none text-md-on-primary-container"
    >
      {initials}
    </span>
  );
}
