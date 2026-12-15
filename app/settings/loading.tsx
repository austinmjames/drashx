import { Skeleton } from "@/app/components/skeleton";

export default function SettingsLoading() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-6 w-full" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full rounded-full" />
        <div className="space-y-3 rounded-3xl border border-border-subtle p-4">
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-11 w-24 rounded-full" />
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="h-11 w-full rounded-full" />
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
    </main>
  );
}
