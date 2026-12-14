import { ReaderSkeleton } from "@/app/components/reader-skeleton";

export default function LoadingChapter() {
  return (
    <main className="flex flex-1 flex-col">
      <ReaderSkeleton />
    </main>
  );
}
