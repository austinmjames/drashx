import { Skeleton } from "@/app/components/skeleton";

export function BrowseSkeleton({ kind = "index" }: { kind?: "index" | "category" | "subcategory" | "book" }) {
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-8 px-4 py-8 md:px-6" aria-busy="true" aria-label="Loading the book browser">
      <Skeleton className={`w-36 max-w-full ${kind === "index" ? "h-5" : "h-11"}`} />
      <div className="flex flex-col gap-3">
        <Skeleton className="size-5" />
        <Skeleton className="h-[35px] w-48 max-w-full" />
        {kind === "index" ? <Skeleton className="h-6 w-full max-w-md" /> : null}
      </div>
      {kind === "book" ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8" aria-hidden="true">
          {Array.from({ length: 16 }, (_, index) => <Skeleton key={index} className="h-11" />)}
        </div>
      ) : (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-[27px] w-32" />
          <ul className="flex flex-col border-t border-border-subtle">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="flex min-h-11 items-center justify-between gap-3 border-b border-border-subtle">
                <Skeleton className="h-5 w-2/5" />
                <Skeleton className="h-5 w-8" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
