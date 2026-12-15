import { Skeleton } from "@/app/components/skeleton";

const variants = {
  list: "Loading projects",
  detail: "Loading the project",
  create: "Loading project creation",
  invite: "Loading the project invitation",
} as const;

/** Same shapes for streamed navigation and the page's Suspense boundary. */
export function ProjectLoading({ view }: { view: keyof typeof variants }) {
  return <main aria-busy="true" aria-label={variants[view]}
    className={`mx-auto grid w-full min-w-0 flex-1 content-start gap-4 px-4 py-8 sm:px-6 sm:py-12 ${view === "invite" ? "max-w-md" : "max-w-2xl"}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Skeleton className="h-9 w-40 max-w-full" />
      {view === "list" && <Skeleton className="h-12 w-36 max-w-full !rounded-full" />}
    </div>
    {view === "list" ? [0, 1, 2].map(row => <div key={row} className="grid gap-2 rounded-2xl bg-md-surface-container p-4">
      <Skeleton className="h-6 w-48 max-w-full" /><Skeleton className="h-4 w-32 max-w-full" />
    </div>) : view === "create" ? <>
      <Skeleton className="h-12 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-12 w-40 max-w-full !rounded-full" />
    </> : view === "invite" ? <>
      <Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-3/4" />
      <div className="flex flex-wrap gap-2"><Skeleton className="h-12 w-28 !rounded-full" /><Skeleton className="h-12 w-28 !rounded-full" /></div>
    </> : <>
      <Skeleton className="h-5 w-32 max-w-full" /><Skeleton className="h-12 w-48 max-w-full !rounded-full" />
      <Skeleton className="h-32 w-full !rounded-2xl" />
    </>}
  </main>;
}
