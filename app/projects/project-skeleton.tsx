import { Skeleton } from "@/app/components/skeleton";

export function ProjectListSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16" aria-busy="true" aria-label="Loading projects">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <Skeleton className="h-9 w-24 shrink-0" />
      </div>
      <ul className="flex flex-col gap-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <li key={index} className="flex flex-col gap-1 rounded border border-border-subtle p-4">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-5 w-16" />
          </li>
        ))}
      </ul>
    </main>
  );
}

export function ProjectFormSkeleton({ newProject = false }: { newProject?: boolean }) {
  return (
    <main
      className={`mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-16 ${newProject ? "gap-6" : "gap-8"}`}
      aria-busy="true"
      aria-label={newProject ? "Loading the new project form" : "Loading the project"}
    >
      {newProject ? (
        <h1 className="text-2xl font-semibold">New project</h1>
      ) : (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-8 w-48 max-w-full" />
          <Skeleton className="h-5 w-16" />
        </div>
      )}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex flex-col gap-1">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-20 w-full" />
        </div>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-9 w-28" />
      </div>
    </main>
  );
}
