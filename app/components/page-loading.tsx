import type { ReactNode } from "react";
import { pageFrame } from "./page-frame";
import { pageTitleClass } from "./page-header";
import { segmentTrackClass } from "./segment-class";
import { Skeleton } from "./skeleton";

const lines = [0, 1, 2].map(row => <div key={row} className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><Skeleton className="h-5 w-48 max-w-full" /><Skeleton className="h-4 w-32 max-w-full" /></div>);
const field = (key: number) => <div key={key} className="grid gap-1"><Skeleton className="h-5 w-24" /><Skeleton className="h-11 w-full !rounded-3xl" /></div>;
/** One drawing for each kind of page, with the same frame, columns and first controls as the page itself. */
const shapes = {
  list: { frame: pageFrame(), actions: 0, body: lines },
  notifications: { frame: pageFrame(), actions: 0, body: <>
    <div className={`${segmentTrackClass} flex h-11`}>{[0, 1].map(tab => <div key={tab} className="grid flex-1 place-items-center"><Skeleton className="h-4 w-16" /></div>)}</div>
    <div className="flex h-11 items-center justify-between"><Skeleton className="h-6 w-44" /><Skeleton className="me-3 size-5" /></div>
    <div className="divide-y divide-border-subtle">{[0, 1, 2, 3].map(row => <div key={row} className="flex gap-3 py-3"><Skeleton className="size-9 shrink-0 !rounded-full" /><div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-5 w-56 max-w-full" /><Skeleton className="h-4 w-full max-w-sm" /></div></div>)}</div>
  </> },
  articles: { frame: pageFrame("wide"), actions: 2, body: <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
    <div className="grid content-start gap-1 rounded-2xl border border-border-subtle bg-md-surface-container p-2">{[0, 1, 2, 3].map(row => <div key={row} className="grid min-h-12 content-center gap-1.5 px-3 py-2"><Skeleton className="h-4 w-40 max-w-full" /><Skeleton className="h-3 w-24 max-w-full" /></div>)}</div>
    <div className="hidden content-start gap-3 rounded-2xl border border-border-subtle bg-canvas p-4 md:grid"><Skeleton className="h-7 w-56 max-w-full" /><Skeleton className="h-40 w-full" /></div>
  </div> },
  export: { frame: pageFrame("workspace", "max-w-[96rem]!"), actions: 0, body: <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
    <div className="grid min-w-0 content-start gap-4"><Skeleton className="h-7 w-32" /><Skeleton className="h-9 w-full" />
      <div className="grid gap-2"><div className="grid gap-4 rounded-2xl border border-border-subtle bg-md-surface-container p-4"><Skeleton className="h-6 w-40 max-w-full" /><div className="grid gap-3 sm:grid-cols-2">{[0, 1].map(field)}</div><Skeleton className="h-40 w-full !rounded-xl" /></div>
        {[0, 1, 2, 3].map(row => <div key={row} className="flex h-14 items-center rounded-2xl border border-border-subtle bg-md-surface-container px-4"><Skeleton className="h-5 w-36 max-w-full" /></div>)}</div></div>
    <div className="grid content-start gap-4 self-start rounded-2xl border border-border-subtle bg-surface p-4"><Skeleton className="h-7 w-32" /><Skeleton className="h-12 w-full" /></div>
  </div> },
  settings: { frame: pageFrame("split"), actions: 0, body: <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(12rem,15rem)_minmax(0,1fr)] lg:items-start lg:gap-x-5">
    <div className={`${segmentTrackClass} grid grid-cols-4 lg:grid-cols-1 lg:before:hidden`}>{[0, 1, 2, 3].map(tab => <div key={tab} className="flex h-14 items-center justify-center lg:h-11 lg:justify-start lg:px-4"><Skeleton className="h-4 w-12 lg:w-24" /></div>)}</div>
    <div className="grid gap-3 rounded-2xl border border-border-subtle bg-md-surface-container p-3 sm:p-5"><Skeleton className="h-5 w-20" /><Skeleton className="h-6 w-full max-w-48" /><Skeleton className="mt-3 h-5 w-24" /><Skeleton className="h-6 w-full max-w-64" /></div>
  </div> },
} satisfies Record<string, { frame: string; actions: number; body: ReactNode }>;

/** Loading layout for a page (#499). The real title shows at once, so only the content is drawn as a placeholder.
 * `cover` is the same layout drawn over the page being left: no second main region, and no title before the page has one. */
export function PageLoading({ title, back = false, shape, cover = false }: { back?: boolean; shape: keyof typeof shapes } & ({ title: string; cover?: false } | { title?: undefined; cover: true })) {
  const Frame = cover ? "div" : "main", { frame, actions, body } = shapes[shape];
  return <Frame aria-busy={cover ? undefined : true} className={frame}>
    <div className="flex min-h-11 items-center gap-1">
      {back && <Skeleton className="-ms-3 size-11 shrink-0 !rounded-full" />}
      {cover ? <Skeleton className="h-8 w-40 max-w-full" /> : <h1 className={pageTitleClass}>{title}</h1>}
      {actions > 0 && <div className="ms-auto flex">{Array.from({ length: actions }, (_, index) => <span key={index} className="grid size-11 place-items-center"><Skeleton className="size-5" /></span>)}</div>}
    </div>
    {body}
  </Frame>;
}
