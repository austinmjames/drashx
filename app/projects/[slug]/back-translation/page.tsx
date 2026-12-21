import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import { ProjectLoading } from "@/app/components/project-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { backTranslationStatus } from "@/lib/back-translation";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";
import { saveBackTranslation } from "./actions";

export const metadata: Metadata = { title: "Back-translation · DrashX", robots: { index: false, follow: false } };

type VerseRow = {
  id: number;
  number: number;
  osis_id: string;
  original_text: string;
};

async function BackTranslationWorkspace({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const bookSlug = typeof query.book === "string" ? query.book : "genesis";
  const chapterNumber = Number(typeof query.chapter === "string" ? query.chapter : "1");
  const catalog = findCatalogBook(bookSlug);
  if (!catalog || !Number.isSafeInteger(chapterNumber) || chapterNumber < 1) notFound();

  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/back-translation`)}`);
  const project = await supabase.from("projects").select("id, slug, title").eq("slug", slug).maybeSingle();
  if (!project.data) notFound();
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!membership) notFound();
  const canEdit = projectAccessFor(membership).allows("edit_translation");

  const book = await supabase.from("books").select("id, title").eq("osis_code", catalog.osis).maybeSingle();
  const chapter = book.data
    ? await supabase.from("chapters").select("id").eq("book_id", book.data.id).eq("number", chapterNumber).maybeSingle()
    : { data: null };
  const verses = chapter.data
    ? await supabase.from("verses").select("id, number, osis_id, original_text").eq("chapter_id", chapter.data.id).order("number").returns<VerseRow[]>()
    : { data: [] as VerseRow[], error: null };
  const verseIds = (verses.data ?? []).map((verse) => verse.id);
  const [translations, backs] = verseIds.length ? await Promise.all([
    supabase.from("project_verse_translations").select("verse_id, body").eq("project_id", project.data.id).in("verse_id", verseIds),
    supabase.from("project_back_translations").select("verse_id, body").eq("project_id", project.data.id).in("verse_id", verseIds),
  ]) : [{ data: [], error: null }, { data: [], error: null }];

  const translationByVerse = new Map((translations.data ?? []).map((row) => [row.verse_id, row.body]));
  const backByVerse = new Map((backs.data ?? []).map((row) => [row.verse_id, row.body]));
  const rtl = catalog.direction === "rtl";

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-4xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <div className={pageBackTitleRowClass}>
        <PageBackLink href={`/projects/${slug}?tab=settings`} label="Back to project settings" />
        <h1 className="text-2xl font-semibold">Back-translation</h1>
      </div>
      <p className="max-w-prose text-sm leading-6 text-fg-secondary">
        Review each verse by writing the project translation back into plain language. DrashX does not generate this text.
      </p>
      <form className="flex flex-wrap items-end gap-2" method="get">
        <label className="grid gap-1 text-sm font-medium">
          Book
          <input name="book" defaultValue={catalog.slug} className={accountControlClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Chapter
          <input name="chapter" type="number" min={1} defaultValue={chapterNumber} className={accountControlClass} />
        </label>
        <button className={accountSecondaryButtonClass} type="submit">Open chapter</button>
      </form>
      {query.error === "forbidden" ? <StatusNotice tone="error">Only translators can save a back-translation.</StatusNotice> : null}
      {query.error === "body" ? <StatusNotice tone="error">Enter a back-translation of up to 8,000 characters.</StatusNotice> : null}
      {query.error === "save" ? <StatusNotice tone="error">The back-translation could not be saved. The database update may not be applied yet.</StatusNotice> : null}
      {query.saved === "1" ? <StatusNotice tone="success">Back-translation saved.</StatusNotice> : null}
      {verses.error || backs.error ? <StatusNotice tone="error">This chapter could not be loaded. Refresh and try again.</StatusNotice> : null}
      {!verses.data?.length ? <StatusNotice tone="warning">No verses are loaded for this chapter yet.</StatusNotice> : null}
      <ol className="grid gap-3">
        {(verses.data ?? []).map((verse) => {
          const translation = translationByVerse.get(verse.id) ?? "";
          const back = backByVerse.get(verse.id) ?? "";
          const status = backTranslationStatus({ original: verse.original_text, translation, backTranslation: back || null });
          return (
            <li key={verse.id} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4">
              <p className="text-sm font-medium">{book.data?.title ?? catalog.title} {chapterNumber}:{verse.number}</p>
              <p lang={rtl ? "he" : "grc"} dir={rtl ? "rtl" : "ltr"} className="whitespace-pre-wrap text-base leading-7">{verse.original_text}</p>
              <p className="whitespace-pre-wrap text-sm leading-6">{translation || "No project translation saved yet."}</p>
              <p className="text-xs text-fg-secondary">
                {status === "ready" ? "Back-translation saved." : status === "missing-translation" ? "Save a project translation before reviewing this verse." : "No back-translation saved yet."}
              </p>
              {canEdit ? (
                <form action={saveBackTranslation.bind(null, slug, verse.id)} className="grid gap-2">
                  <input type="hidden" name="book" value={catalog.slug} />
                  <input type="hidden" name="chapter" value={String(chapterNumber)} />
                  <label className="grid gap-1 text-sm font-medium">
                    Back-translation
                    <textarea name="body" rows={3} defaultValue={back} className={`${accountControlClass} py-2`} />
                  </label>
                  <PendingSubmitButton pendingLabel="Saving back-translation…" className={`${accountSecondaryButtonClass} w-fit`}>Save back-translation</PendingSubmitButton>
                </form>
              ) : back ? <p className="whitespace-pre-wrap text-sm leading-6">{back}</p> : null}
            </li>
          );
        })}
      </ol>
      <Link href={`/projects/${slug}/commentary/${catalog.slug}/${chapterNumber}`} className="text-sm font-medium text-md-primary">Open this chapter in the editor</Link>
    </main>
  );
}

export default function Page(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<ProjectLoading view="detail" />}>
      <BackTranslationWorkspace {...props} />
    </Suspense>
  );
}
