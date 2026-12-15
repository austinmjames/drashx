export const accountControlClass =
  "min-h-12 w-full rounded-lg border border-border-control bg-surface px-4 text-base text-fg-primary focus-visible:border-md-primary focus-visible:outline-2 focus-visible:outline-md-primary";

export const accountButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-md-primary px-6 text-sm font-medium text-md-on-primary hover:bg-md-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export const accountSecondaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-md-secondary-container px-5 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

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
