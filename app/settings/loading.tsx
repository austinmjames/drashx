import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function SettingsLoading() {
  return (
    <main aria-busy="true" className={pageFrame("split")}>
      <Skeleton className="h-7 w-32" />
      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(12rem,15rem)_minmax(0,1fr)] lg:items-start lg:gap-x-5">
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-border-subtle bg-md-surface-container p-1 lg:grid-cols-1">
          {Array.from({length:4},(_,i)=><Skeleton key={i} className="h-12 rounded-lg lg:h-11"/>)}
        </div>
        <div className="grid gap-3 rounded-2xl border border-border-subtle bg-md-surface-container p-3 sm:p-5">
          <Skeleton className="h-5 w-20"/><Skeleton className="h-6 w-full max-w-48"/>
          <Skeleton className="mt-3 h-5 w-24"/><Skeleton className="h-6 w-full max-w-64"/>
        </div>
      </div>
    </main>
  );
}
