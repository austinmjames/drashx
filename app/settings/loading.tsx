import { Skeleton } from "@/app/components/skeleton";

export default function SettingsLoading() {
  return (
    <main aria-busy="true" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
      <Skeleton className="h-7 w-32" />
      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(12rem,15rem)_minmax(0,1fr)] lg:items-start lg:gap-x-5">
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-border-subtle bg-md-surface-container p-1 lg:grid-cols-1">
          {Array.from({length:4},(_,i)=><Skeleton key={i} className="h-12 rounded-lg lg:h-11"/>)}
        </div>
        <div className="grid gap-3 rounded-2xl border border-border-subtle bg-md-surface-container p-3 sm:p-5">
          <Skeleton className="h-6 w-28" />
          <div className="flex items-center gap-3"><Skeleton className="size-10 shrink-0 rounded-full"/><Skeleton className="h-6 w-full max-w-sm"/></div>
          <Skeleton className="h-5 w-28"/><Skeleton className="h-11 w-full max-w-lg"/>
          <Skeleton className="h-5 w-28"/><Skeleton className="h-7 w-full max-w-xs"/>
        </div>
      </div>
    </main>
  );
}
