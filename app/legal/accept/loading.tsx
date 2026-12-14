import { Skeleton } from "@/app/components/skeleton";

export default function AcceptLegalLoading() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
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
