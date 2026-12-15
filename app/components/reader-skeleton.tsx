import { Skeleton } from "@/app/components/skeleton";

/** Matches the reader: a toolbar, a chapter heading, and verse rows. */
export function ReaderSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-4 md:px-6" aria-busy="true" aria-label="Loading the chapter">
      <div className="mb-6 flex justify-between gap-2 rounded-[1.5rem] border border-border-strong bg-surface-elevated p-1.5"><Skeleton className="h-11 w-32 !rounded-full" /><Skeleton className="h-11 w-24 !rounded-full" /></div>
      <Skeleton className="mb-2 h-3 w-24" />
      <Skeleton className="mb-6 h-9 w-48" />
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex gap-3 border-b border-border-subtle py-4">
          <Skeleton className="mt-1 h-4 w-6" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-6 w-5/6" />
          </div>
        </div>
      ))}
    </div>
  );
}
