import { pageTitleClass } from "./page-header";
import { Skeleton } from "./skeleton";

const widths = { reading: "max-w-3xl", wide: "max-w-6xl" } as const;
/** Loading layout for list and split pages (#499). The real title shows at once, so only the content is drawn as a placeholder. */
export function PageLoading({ title, back = false, shape }: { title: string; back?: boolean; shape: "list" | "split" }) {
  return <main aria-busy="true" className={`mx-auto grid w-full min-w-0 flex-1 content-start gap-3 p-4 sm:px-6 ${widths[shape === "list" ? "reading" : "wide"]}`}>
    <div className="flex min-h-11 items-center gap-1">{back && <Skeleton className="size-11 shrink-0 !rounded-full" />}<h1 className={pageTitleClass}>{title}</h1></div>
    {shape === "list" ? [0, 1, 2].map(row => <div key={row} className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><Skeleton className="h-5 w-48 max-w-full" /><Skeleton className="h-4 w-32 max-w-full" /></div>)
      : <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(12rem,20rem)_minmax(0,1fr)]">
        <div className="grid content-start gap-2 rounded-2xl bg-md-surface-container p-3">{[0, 1, 2, 3].map(row => <Skeleton key={row} className="h-12 w-full" />)}</div>
        <div className="hidden content-start gap-3 rounded-2xl border border-border-subtle p-4 md:grid"><Skeleton className="h-7 w-56 max-w-full" /><Skeleton className="h-40 w-full" /></div>
      </div>}
  </main>;
}
