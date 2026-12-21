import Link from "next/link";

export default function PublishedCommentaryMissing() {
  return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-4 py-8">
    <h1 className="text-2xl font-semibold">This commentary is not public</h1>
    <p className="text-fg-secondary">The page may be unpublished, or the link may be incomplete.</p>
    <Link href="/read" className="inline-flex min-h-11 items-center font-medium text-md-primary">Browse texts</Link>
  </main>;
}
