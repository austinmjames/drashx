import { Skeleton } from "@/app/components/skeleton";

function ReadingColumn({ project }: { project: boolean }) {
  return <div className={`mx-auto flex w-full min-w-0 flex-col px-4 pb-16 pt-4 md:px-6 ${project ? "" : "md:max-w-[720px]"}`}>
    <div className="mb-3 flex h-14 items-center justify-between gap-2 border-b border-border-subtle"><Skeleton className="h-6 w-40 max-w-[65%]" /><div className="flex shrink-0 items-center">{project && <><Skeleton className="size-11 !rounded-full"/><Skeleton className="size-11 !rounded-full"/></>}<Skeleton className="size-11 !rounded-full" /></div></div>
    <Skeleton className="mb-2 h-3 w-24" />
    {Array.from({ length: 6 }, (_, index) => <div key={index} className="relative py-4">
      <Skeleton className="absolute start-1 top-5 h-3 w-4" />
      <div className="flex min-w-0 flex-col gap-4 ps-14">
        <Skeleton className="ms-auto h-9 w-full max-w-[34rem]" />
        <Skeleton className="h-5 w-5/6" />
      </div>
    </div>)}
  </div>;
}

export function ReaderSkeleton({ project = false }: { project?: boolean }) {
  return <div role="status" aria-busy="true" data-reader-workspace aria-label={project ? "Loading the project reader" : "Loading the chapter"}
    data-studio-recall data-studio-columns={project ? "open" : undefined} className={project ? "mx-auto grid w-full min-w-0 grid-cols-1 items-start md:grid-cols-[minmax(0,1fr)_minmax(18rem,var(--studio-pane,38%))] md:gap-3 lg:gap-5" : "w-full"}>
    <ReadingColumn project={project} />
    {project && <div data-project-commentary-placeholder aria-hidden="true"
      className="hidden min-w-0 self-start rounded-3xl bg-md-surface-container p-4 md:me-4 md:grid md:gap-3 lg:p-5">
      <Skeleton className="mb-2 h-4 w-28" />
      <Skeleton className="h-4 w-3/4" />
    </div>}
  </div>;
}
