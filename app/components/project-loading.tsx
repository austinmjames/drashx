import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

const variants = {
  list: "Loading projects",
  detail: "Loading the project",
  create: "Loading project creation",
  invite: "Loading the project invitation",
} as const;

/** Same shapes for streamed navigation and the page's Suspense boundary. `cover` draws them over the page being left, so it adds no second main region. */
export function ProjectLoading({ view, cover = false }: { view: keyof typeof variants; cover?: boolean }) {
  const Frame = cover ? "div" : "main";
  return <Frame aria-busy={cover ? undefined : true} aria-label={cover ? undefined : variants[view]}
    className={pageFrame(view === "detail" ? "split" : view === "invite" ? "narrow" : "reading")}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Skeleton className="h-9 w-40 max-w-full" />
      {view === "list" && <Skeleton className="h-12 w-36 max-w-full !rounded-full" />}{view==="detail"&&<Skeleton className="h-11 w-32 max-w-full !rounded-full"/>}
    </div>
    {view === "list" ? [0, 1, 2].map(row => <div key={row} className="grid gap-2 rounded-2xl bg-md-surface-container p-4">
      <Skeleton className="h-6 w-48 max-w-full" /><Skeleton className="h-4 w-32 max-w-full" />
    </div>) : view === "create" ? <>
      <Skeleton className="h-12 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-12 w-40 max-w-full !rounded-full" />
    </> : view === "invite" ? <>
      <Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-3/4" />
      <div className="flex flex-wrap gap-2"><Skeleton className="h-12 w-28 !rounded-full" /><Skeleton className="h-12 w-28 !rounded-full" /></div>
    </> : <>
      <Skeleton className="h-12 w-full !rounded-2xl sm:max-w-96" />
      <div className="grid gap-2 rounded-2xl bg-md-surface-container p-3"><div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2"><Skeleton className="size-[4.5rem] !rounded-xl"/><div className="grid gap-2"><Skeleton className="h-5 w-32 max-w-full"/><Skeleton className="h-7 w-full"/><Skeleton className="h-6 w-4/5"/></div></div><Skeleton className="h-4 w-56 max-w-full"/></div>
      <Skeleton className="h-6 w-40 max-w-full" /><Skeleton className="h-36 w-full !rounded-2xl" />
    </>}
  </Frame>;
}
