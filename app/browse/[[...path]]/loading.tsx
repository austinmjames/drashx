import { Skeleton } from "@/app/components/skeleton";

export default function LoadingBrowse() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8 md:px-6" aria-busy="true" aria-label="Loading texts">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid gap-2 rounded-2xl bg-md-surface-container p-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    </main>
  );
}
