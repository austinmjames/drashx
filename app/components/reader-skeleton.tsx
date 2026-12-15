import { Skeleton } from "@/app/components/skeleton";

/** Shares the chapter header, verse-number gutter, and scripture grid with the reader. */
export function ChapterSkeleton({
  rows,
  direction = "rtl",
  sideBySide = false,
  show = "both",
}: {
  rows: number;
  direction?: "rtl" | "ltr";
  sideBySide?: boolean;
  show?: "both" | "original" | "translation";
}) {
  return (
    <div aria-hidden="true" className="mb-10">
      <div className="mb-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-[27px] w-48 max-w-full" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex gap-3 border-b border-border-subtle py-4">
          <div className="min-h-11 w-11 shrink-0 pt-1">
            <Skeleton className="h-3 w-4" />
          </div>
          <div className={`min-w-0 flex-1 ${sideBySide ? "flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-6" : "flex flex-col gap-3"}`}>
            {show !== "translation" ? (
              <Skeleton className={`h-9 w-5/6 ${direction === "rtl" ? "ml-auto" : ""}`} />
            ) : null}
            {show !== "original" ? <Skeleton className="h-[26px] w-5/6" /> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ReaderSkeleton() {
  return (
    <div
      className="mx-auto flex w-full flex-1 flex-col px-4 pb-16 md:max-w-[720px] md:px-6"
      aria-busy="true"
      aria-label="Loading the chapter"
      role="region"
    >
      <div className="-mx-4 mb-6 flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-3 md:-mx-6 md:px-6">
        <Skeleton className="h-11 w-36" />
        <Skeleton className="size-11 shrink-0" />
      </div>
      <ChapterSkeleton rows={6} />
    </div>
  );
}
