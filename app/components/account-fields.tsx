export const accountControlClass =
  "min-h-11 w-full rounded-xl border border-border-control bg-surface px-3 text-base text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export const accountButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

export const accountSecondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-control bg-surface px-4 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/** Initials stand in for an avatar. This release does not collect a picture. */
export function ProfileInitials({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-8 items-center justify-center rounded-full border border-border-control bg-surface-elevated font-mono text-[11px] leading-none font-medium text-fg-primary"
    >
      {initials}
    </span>
  );
}
