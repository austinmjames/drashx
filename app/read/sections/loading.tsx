import { Skeleton } from "@/app/components/skeleton";

export default function LoadingSections() {
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-8 md:px-6" aria-busy="true" aria-label="Loading sections">
      <Skeleton className="h-11 w-32" />
      <Skeleton className="h-8 w-48 max-w-full" />
      <div className="grid gap-2">
        {Array.from({length:4},(_,index) => <Skeleton key={index} className="h-11 w-full" />)}
      </div>
    </main>
  );
}
