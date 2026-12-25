/** Shared Material 3 visual shell for centered modal dialogs.
 * Layout and accessibility/confirmation behavior remain with their owning
 * component; theme surfaces and scrim are centralized here. */
export const dialogSurfaceClass = "rounded-2xl border border-border-control bg-md-dialog text-fg-primary shadow-xl backdrop:bg-scrim/50 forced-colors:border-2";

/** A sheet along the bottom of a phone (#498). Add padding and a maximum height. */
export const sheetSurfaceClass = "dx-scroll fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-lg overflow-auto overscroll-contain rounded-t-2xl bg-md-dialog pb-[max(0.75rem,env(safe-area-inset-bottom))] text-fg-primary shadow-xl backdrop:bg-scrim/50 forced-colors:border-2";

/** A small menu or card placed beside the button that opened it (#498). The page behind is not dimmed. */
export const anchoredSurfaceClass = "overflow-auto rounded-2xl bg-md-dialog text-fg-primary shadow-xl ring-1 ring-border-subtle backdrop:bg-transparent forced-colors:border-2";
