import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function AcceptLegalLoading() {
  return (
    <main className={pageFrame()}>
      <div className="flex flex-col gap-3">
        <Skeleton className="size-6" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-11 w-64" />
        <Skeleton className="h-11 w-56" />
        <Skeleton className="h-11 w-52" />
      </div>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-36" />
    </main>
  );
}
