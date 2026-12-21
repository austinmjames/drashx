import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import { ProjectLoading } from "@/app/components/project-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";
import { addProjectLanguage, saveProjectLanguageVerse } from "./actions";

export const metadata: Metadata = { title: "Project languages · DrashX", robots: { index: false, follow: false } };

async function LanguagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/languages`)}`);
  const project = await supabase.from("projects").select("id, slug, title").eq("slug", slug).maybeSingle();
  if (!project.data) notFound();
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!membership) notFound();
  const access = projectAccessFor(membership);
  const languages = await supabase.from("project_target_languages").select("locale, label, direction").eq("project_id", project.data.id).order("label");
  const locale = typeof query.locale === "string" ? query.locale : languages.data?.[0]?.locale;
  const selected = languages.data?.find((language) => language.locale === locale) ?? null;
  const catalog = findCatalogBook(typeof query.book === "string" ? query.book : "genesis");
  const chapterNumber = Number(typeof query.chapter === "string" ? query.chapter : "1");
  const book = catalog ? await supabase.from("books").select("id, title").eq("osis_code", catalog.osis).maybeSingle() : { data: null };
  const chapter = book.data && Number.isSafeInteger(chapterNumber)
    ? await supabase.from("chapters").select("id").eq("book_id", book.data.id).eq("number", chapterNumber).maybeSingle()
    : { data: null };
  const verses = chapter.data
    ? await supabase.from("verses").select("id, number, original_text").eq("chapter_id", chapter.data.id).order("number")
    : { data: [] };
  const saved = selected && verses.data?.length
    ? await supabase.from("project_language_verses").select("verse_id, body").eq("project_id", project.data.id).eq("locale", selected.locale).in("verse_id", verses.data.map((verse) => verse.id))
    : { data: [] };
  const bodyByVerse = new Map((saved.data ?? []).map((row) => [row.verse_id, row.body]));

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-4xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <div className={pageBackTitleRowClass}>
        <PageBackLink href={`/projects/${slug}?tab=settings`} label="Back to project settings" />
        <h1 className="text-2xl font-semibold">Project languages</h1>
      </div>
      <p className="max-w-prose text-sm leading-6 text-fg-secondary">
        English stays on the existing project translation. Add another target language to write that rendering beside the same verses.
      </p>
      {languages.error ? <StatusNotice tone="error">Project languages could not be loaded. The database update may not be applied yet.</StatusNotice> : null}
      {query.error === "invalid" ? <StatusNotice tone="error">Enter a language tag such as es or he, and a short name.</StatusNotice> : null}
      {query.error === "save" ? <StatusNotice tone="error">The language change could not be saved.</StatusNotice> : null}
      {query.added === "1" ? <StatusNotice tone="success">Language added.</StatusNotice> : null}
      {query.saved === "1" ? <StatusNotice tone="success">Translation saved.</StatusNotice> : null}
      {access.isOwner ? (
        <form action={addProjectLanguage.bind(null, slug)} className="grid gap-2 rounded-2xl bg-md-surface-container p-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Language tag<input name="locale" required placeholder="es" className={accountControlClass} /></label>
          <label className="grid gap-1 text-sm font-medium">Name<input name="label" required placeholder="Spanish" className={accountControlClass} /></label>
          <PendingSubmitButton pendingLabel="Adding language…" className={`${accountSecondaryButtonClass} w-fit`}>Add language</PendingSubmitButton>
        </form>
      ) : null}
      <ul className="flex flex-wrap gap-2">
        {(languages.data ?? []).map((language) => (
          <li key={language.locale}>
            <a href={`/projects/${slug}/languages?locale=${encodeURIComponent(language.locale)}`} className={accountSecondaryButtonClass}>{language.label}</a>
          </li>
        ))}
      </ul>
      {selected ? (
        <ol className="grid gap-3">
          {(verses.data ?? []).map((verse) => (
            <li key={verse.id} className="grid gap-2 rounded-2xl bg-md-surface-container p-4">
              <p className="text-sm font-medium">{book.data?.title ?? "Chapter"} {chapterNumber}:{verse.number}</p>
              <p lang={catalog?.direction === "rtl" ? "he" : "grc"} dir={catalog?.direction === "rtl" ? "rtl" : "ltr"} className="whitespace-pre-wrap">{verse.original_text}</p>
              {access.allows("edit_translation") ? (
                <form action={saveProjectLanguageVerse.bind(null, slug, selected.locale, verse.id)} className="grid gap-2">
                  <label className="grid gap-1 text-sm font-medium">
                    {selected.label}
                    <textarea name="body" rows={3} dir={selected.direction} lang={selected.locale} defaultValue={bodyByVerse.get(verse.id) ?? ""} className={`${accountControlClass} py-2`} />
                  </label>
                  <PendingSubmitButton pendingLabel="Saving translation…" className={`${accountSecondaryButtonClass} w-fit`}>Save translation</PendingSubmitButton>
                </form>
              ) : <p dir={selected.direction} lang={selected.locale} className="whitespace-pre-wrap">{bodyByVerse.get(verse.id) || "No translation saved yet."}</p>}
            </li>
          ))}
        </ol>
      ) : <p className="text-sm text-fg-secondary">No additional language has been added yet.</p>}
    </main>
  );
}

export default function Page(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Suspense fallback={<ProjectLoading view="detail" />}><LanguagesPage {...props} /></Suspense>;
}
