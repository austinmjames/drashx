import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function LegalDocumentLoading() {
  return (
    <main className={pageFrame()}>
      <div className="flex flex-col gap-3">
        <Skeleton className="size-6" />
        <Skeleton className="h-8 w-2/3 max-w-sm" />
        <Skeleton className="h-4 w-28" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </main>
  );
}
