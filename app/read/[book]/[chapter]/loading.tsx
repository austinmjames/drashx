import { ReaderSkeleton } from "@/app/components/reader-skeleton";

export default function LoadingChapter() {
  return (
    <main data-dx-public-reader className="flex flex-1 flex-col">
      <ReaderSkeleton />
    </main>
  );
}
