import { Skeleton } from "@/app/components/skeleton";

export default function LoadingPublishedCommentary() {
  return <main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-40 w-full" /></main>;
}
