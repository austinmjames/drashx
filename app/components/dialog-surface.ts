/** Shared Material 3 visual shell for centered modal dialogs.
 * Layout and accessibility/confirmation behavior remain with their owning
 * component; theme surfaces and scrim are centralized here. */
export const dialogSurfaceClass = "rounded-2xl border border-border-control bg-md-dialog text-fg-primary shadow-xl backdrop:bg-scrim/50 forced-colors:border-2";

/** A sheet along the bottom of a phone (#498). Add side padding, a maximum height in `dvh` and a `sheetHeaderClass` row.
 * Use it only where the same element is also a popover on wide screens; anything else belongs in `ModalDialog sheet`. */
export const sheetSurfaceClass = "dx-scroll fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-lg scroll-pt-16 overflow-auto overscroll-contain rounded-t-2xl bg-md-dialog pb-[max(0.75rem,env(safe-area-inset-bottom))] text-fg-primary shadow-xl backdrop:bg-scrim/50 forced-colors:border-2";

/** The first row of a sheet: its title and Close button stay in view while the list under them scrolls.
 * It carries the top padding, so nothing shows above it. */
export const sheetHeaderClass = "sticky top-0 z-10 bg-md-dialog pt-2";

/** A small menu or card placed beside the button that opened it (#498). The page behind is not dimmed. */
export const anchoredSurfaceClass = "overflow-auto rounded-2xl bg-md-dialog text-fg-primary shadow-xl ring-1 ring-border-subtle backdrop:bg-transparent forced-colors:border-2";
