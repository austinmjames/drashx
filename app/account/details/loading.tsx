import { pageFrame } from "@/app/components/page-frame";
import { Skeleton } from "@/app/components/skeleton";

export default function AccountDetailsLoading() {
  return (
    <main className={pageFrame("narrow")}>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-24 w-full" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </main>
  );
}
