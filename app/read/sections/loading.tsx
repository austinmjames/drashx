import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function LoadingSections() {
  return (
    <main className={pageFrame()} aria-busy="true" aria-label="Loading sections">
      <Skeleton className="h-11 w-32" />
      <Skeleton className="h-8 w-48 max-w-full" />
      <div className="grid gap-2">
        {Array.from({length:4},(_,index) => <Skeleton key={index} className="h-11 w-full" />)}
      </div>
    </main>
  );
}
