"use client";

import { isMarketingPath } from "@/lib/project-navigation";
import { pageFrame } from "./page-frame";
import { PageLoading } from "./page-loading";
import { ProjectLoading } from "./project-loading";
import { ReaderSkeleton } from "./reader-skeleton";
import { Skeleton } from "./skeleton";

/** Where the placeholder sits: over the whole page below the header, or over the part a tab changes. */
export type SkeletonPlace = { part: "page" | "panel"; top: number; left: number; width: number; height: number };

const shown = (node: Element | null | undefined): node is Element => !!node?.getClientRects().length && !node.closest("[hidden]");

/** Measured once, when the wait becomes noticeable, so a quick page never pays for it. */
export function measureSkeletonPlace(trigger: Element | null): SkeletonPlace | null {
  const content = document.querySelector("[data-dx-route-content]");
  if (!content) return null;
  if (trigger?.isConnected) {
    const main = trigger.closest("main"), panel = main && [...main.querySelectorAll("[data-dx-route-panel]")].find(shown);
    if (panel) { const box = panel.getBoundingClientRect(); return { part: "panel", top: box.top + scrollY, left: box.left + scrollX, width: box.width, height: box.height }; }
    const tabs = trigger.closest("nav");
    if (main && tabs) {
      const box = tabs.getBoundingClientRect(), frame = main.getBoundingClientRect(), style = getComputedStyle(main);
      const left = frame.left + parseFloat(style.paddingLeft), right = frame.right - parseFloat(style.paddingRight);
      return { part: "panel", top: box.bottom + scrollY, left: left + scrollX, width: right - left, height: Math.max(frame.bottom, innerHeight) - box.bottom };
    }
  }
  // The rail, the header and the phone's bottom bar stay in view and in use.
  const box = content.getBoundingClientRect(), header = [...document.querySelectorAll("header.sticky")].find(shown)?.getBoundingClientRect().bottom ?? 0;
  const bar = [...document.querySelectorAll("[data-mobile-workspace-bar]")].find(shown)?.getBoundingClientRect().top ?? innerHeight, top = Math.max(0, box.top, header);
  return { part: "page", top, left: box.left, width: box.width, height: Math.max(0, bar - top) };
}

/** The shape of the page being opened, by its address. */
function Shape({ path }: { path: string }) {
  const [area, second, third] = path.split("/").filter(Boolean);
  if (area === "read" && second && second !== "sections") return <ReaderSkeleton />;
  if (area === "projects") {
    if (third === "commentary" && !path.includes("/introductions/") || third === "english") return <ReaderSkeleton project />;
    if (third === "articles") return <PageLoading cover shape={path.endsWith("/import") ? "list" : "articles"} />;
    if (third === "export") return <PageLoading cover shape="export" />;
    return <ProjectLoading cover view={!second ? "list" : second === "new" || second === "import" ? "create" : "detail"} />;
  }
  if (area === "settings") return <PageLoading cover shape="settings" />;
  if (area === "review" && !second) return <PageLoading cover shape="notifications" />;
  if (area === "research" && (second === "maps" || second === "timeline" || second === "maps-timelines")) return <div className={pageFrame("workspace")}><Skeleton className="h-9 w-40" /><Skeleton className="h-11 w-full max-w-5xl !rounded-full" /><Skeleton className="h-[60vh] w-full !rounded-2xl" /></div>;
  if (isMarketingPath(path)) return <div className={pageFrame()}><Skeleton className="h-9 w-3/4" /><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-5/6" /><Skeleton className="h-64 w-full !rounded-2xl" /></div>;
  return <PageLoading cover shape="list" />;
}

/** The page being opened, drawn over the one being left. The old page stays underneath untouched, so going back or a failure
 * loses no draft and no scroll position. It is already past the delay, so the bars show at once.
 * It lies under the rail and the bottom bar; `app/layout.tsx` keeps the old page's own raised parts beneath it. */
export function RouteSkeleton({ path, place: { part, ...box } }: { path: string; place: SkeletonPlace }) {
  return <div aria-hidden="true" data-dx-route-skeleton={part} style={box} className={`${part === "page" ? "fixed" : "absolute"} z-[19] overflow-hidden bg-canvas [&_.skeleton-bar]:![animation-delay:0ms] [&_.skeleton-slot]:![animation-delay:0ms]`}>
    {part === "page" ? <Shape path={path} /> : <div className="grid gap-4 py-4">
      <Skeleton className="h-6 w-40 max-w-full" />
      {[0, 1, 2].map(row => <div key={row} className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><Skeleton className="h-5 w-48 max-w-full" /><Skeleton className="h-4 w-full max-w-md" /></div>)}
    </div>}
  </div>;
}
