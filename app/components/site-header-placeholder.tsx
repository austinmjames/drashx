import { DxMonogram } from "./dx-monogram";
import { Skeleton } from "./skeleton";

/** The asynchronous header owns all real navigation and account context.
 * This inert placeholder reserves the same header height and safe area without
 * exposing obsolete controls or guessing whether the visitor is signed in. */
export function SiteHeaderPlaceholder() {
  return (
    <div aria-hidden="true" data-site-header-placeholder className="sticky top-0 z-30 bg-md-surface-container pt-[env(safe-area-inset-top)] md:pt-0">
      <div className="dx-site-header-frame mx-auto flex min-h-16 w-full max-w-6xl items-center gap-1 px-2 py-2 sm:gap-3 md:px-6">
        <div className="grid min-h-11 min-w-11 shrink-0 place-items-center text-fg-secondary">
          <DxMonogram className="h-6 w-9" />
        </div>
        <Skeleton className="h-11 min-w-0 flex-1 overflow-hidden rounded-full! border border-border-subtle [&>.skeleton-bar]:bg-surface" />
        <Skeleton className="size-11 shrink-0 overflow-hidden rounded-full! [&>.skeleton-bar]:bg-surface" />
      </div>
    </div>
  );
}
