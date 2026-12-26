import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function ProfileLoading() {
  return (
    <main className={pageFrame("narrow")}>
      <div className="flex items-center gap-3">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-8 w-28" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </main>
  );
}
