import { announceNavigation } from "@/lib/navigation-start";

/** Tells the page a navigation began, whichever link or script started it, so a slow page can show its skeleton (`route-feedback.tsx`). */
export function onRouterTransitionStart(url: string, type: "push" | "replace" | "traverse") {
  // Back and forward come from the browser's own copy of the page.
  if (type !== "traverse") announceNavigation(url);
}
