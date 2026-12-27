import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function LoadingBrowse() {
  return (
    <main className={pageFrame()} aria-busy="true" aria-label="Loading texts">
      <Skeleton className="h-8 w-48 max-w-full" />
      <Skeleton className="h-4 w-64 max-w-full" />
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid gap-2 rounded-2xl bg-md-surface-container p-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    </main>
  );
}
