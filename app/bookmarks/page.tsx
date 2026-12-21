import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Skeleton } from "@/app/components/skeleton";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Bookmarks · DrashX",
  robots: { index: false, follow: false },
};

export default function BookmarksPage() {
  return (
    <Suspense fallback={<main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8"><h1 className="font-display text-3xl font-semibold">Bookmarks and highlights</h1><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></main>}>
      <BookmarksBody />
    </Suspense>
  );
}

async function BookmarksBody() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/bookmarks");
  const marks = await supabase
    .from("personal_verse_marks")
    .select("id, kind, created_at, verses(osis_id, number, chapters(number, books(osis_code)))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className="font-display text-3xl font-semibold">Bookmarks and highlights</h1>
      {marks.error ? (
        <p className="text-sm text-fg-secondary">Bookmarks are not available yet.</p>
      ) : (marks.data ?? []).length === 0 ? (
        <p className="text-sm text-fg-secondary">No bookmarks or highlights yet. Open a chapter and mark a verse.</p>
      ) : (
        <ul className="grid gap-2">
          {(marks.data ?? []).map((mark) => {
            const verse = mark.verses as unknown as { osis_id: string; number: number; chapters: { number: number; books: { osis_code: string } | null } | null } | null;
            const book = verse?.chapters?.books?.osis_code ? findCatalogBook(verse.chapters.books.osis_code) : null;
            const chapter = verse?.chapters?.number;
            const href = book && chapter && verse ? `/read/${book.slug}/${chapter}/${verse.number}` : "/read";
            return (
              <li key={mark.id}>
                <Link href={href} className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-md-surface-container px-4 text-sm focus-visible:outline-2 focus-visible:outline-focus-ring">
                  <span>{book ? `${book.title} ${chapter}:${verse?.number}` : verse?.osis_id ?? "Verse"}</span>
                  <span className="text-fg-secondary">{mark.kind === "highlight" ? "Highlight" : "Bookmark"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
