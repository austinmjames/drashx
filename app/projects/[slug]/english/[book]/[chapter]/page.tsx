import { StatusNotice } from "@/app/components/status-notice";
import { ChevronDown, Languages, RotateCcw, Save } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";

export const metadata = { title: "Project English · DrashX", robots: { index: false } };

type Props = PageProps<"/projects/[slug]/english/[book]/[chapter]">;
type Verse = {
  verse_id: number;
  verse_number: number;
  suffix: string;
  original: string;
  english: string;
  is_edited: boolean;
};

export default function ProjectEnglishPage(props: Props) {
  return (
    <Suspense fallback={<main className="flex flex-1 flex-col"><ReaderSkeleton /></main>}>
      <Chapter {...props} />
    </Suspense>
  );
}

const control = accountSecondaryButtonClass;

async function Chapter({ params, searchParams }: Props) {
  const { slug, book, chapter } = await params;
  const query = await searchParams;
  const catalogBook = findCatalogBook(book);
  const chapterNumber = Number(chapter);
  if (!catalogBook || !catalogBook.chapters.includes(chapterNumber)) notFound();

  const projectPath = `/projects/${encodeURIComponent(slug)}`;
  const chapterPath = (number: number) => `${projectPath}/english/${catalogBook.slug}/${number}`;
  const path = chapterPath(chapterNumber);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(path)}`);

  const { data: project } = await supabase.from("projects").select("id, title").eq("slug", slug).maybeSingle();
  if (!project) notFound();
  const { data: member } = await supabase.from("project_members").select("role")
    .eq("project_id", project.id).eq("user_id", user.id).maybeSingle();
  if (!member) notFound();
  const canEdit = member.role === "owner" || member.role === "editor";
  const { data, error } = await supabase.rpc("project_english_chapter", {
    p_project_id: project.id, p_book_slug: catalogBook.slug, p_chapter: chapterNumber,
  });
  if (error) {
    return <main className="mx-auto w-full max-w-3xl p-6">
      <Link className={control} href={projectPath}>Back to project</Link>
      <div className="mt-4"><StatusNotice tone="error">Couldn’t load the project’s English. Try again in a moment.</StatusNotice></div>
    </main>;
  }
  const verses = (data ?? []) as Verse[];
  if (!verses.length) notFound();
  const projectId = project.id;
  const canonicalBook = catalogBook.slug;

  async function save(form: FormData) {
    "use server";
    const { supabase, user } = await currentUser();
    if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(path)}`);
    const verseId = Number(form.get("verseId"));
    const body = form.get("body");
    const intent = form.get("intent");
    if (!Number.isSafeInteger(verseId) || verseId < 1) redirect(`${path}?result=failed`);
    if (intent !== "reset" && (intent !== "save" || typeof body !== "string" || !body.trim())) {
      redirect(`${path}?result=blank#verse-${verseId}`);
    }
    const { error } = await supabase.rpc("save_project_english", {
      p_project_id: projectId, p_book_slug: canonicalBook, p_chapter: chapterNumber,
      p_verse_id: verseId, p_body: intent === "reset" ? null : (body as string).trim(),
    });
    redirect(`${path}?result=${error ? "failed" : intent === "reset" ? "reset" : "saved"}#verse-${verseId}`);
  }

  const chapterIndex = catalogBook.chapters.indexOf(chapterNumber);
  const prev = catalogBook.chapters[chapterIndex - 1];
  const next = catalogBook.chapters[chapterIndex + 1];
  const status = query.result === "saved" ? "Translation saved."
    : query.result === "reset" ? "Translation reset to the current base text."
    : query.result === "blank" ? "Enter English text before saving."
    : query.result === "failed" ? "Couldn’t change the translation. Check your access and try again."
    : null;
  const lang = catalogBook.direction === "rtl" ? "he" : "grc";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
      <header>
        <Link href={projectPath} className={control}>Back to {project.title}</Link>
        <h1 className="mt-4 text-2xl font-semibold">{catalogBook.title} {chapterNumber}</h1>
        <p className="text-sm">Project English · Base: {catalogBook.translationTitle}</p>
      </header>
      <nav aria-label="Chapters" className="flex flex-wrap gap-3">
        {prev ? <Link className={control} href={chapterPath(prev)}>Previous chapter</Link> : null}
        {next ? <Link className={control} href={chapterPath(next)}>Next chapter</Link> : null}
      </nav>
      {status ? <StatusNotice tone={query.result === "failed" ? "error" : query.result === "blank" ? "warning" : "success"}>{status}</StatusNotice> : null}
      <ol className="flex flex-col gap-3">
        {verses.map((verse) => (
          <li id={`verse-${verse.verse_id}`} className="scroll-mt-20 break-words rounded border border-border-control p-4" key={verse.verse_id}>
            <h2 className="text-sm font-semibold">Verse {verse.verse_number}{verse.suffix}</h2>
            {verse.original ? <p className="mt-2" lang={lang} dir={catalogBook.direction}>{verse.original}</p> : null}
            <p className="mt-2 whitespace-pre-wrap" lang="en">{verse.english || "No base English is available."}</p>
            {verse.is_edited ? <p className="mt-1 text-xs">Project edit</p> : null}
            {canEdit ? (
              <details className="group mt-2" open={query.edit === String(verse.verse_id) || undefined}>
                <summary className={`${control} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                  <Languages aria-hidden="true" className="size-4" /> Edit English
                  <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
                </summary>
                <form action={save} className="mt-2 flex flex-col gap-2">
                  <input type="hidden" name="verseId" value={verse.verse_id} />
                  <label className="flex flex-col gap-1 text-sm">
                    English translation
                    <textarea name="body" lang="en" rows={3} required defaultValue={verse.english}
                      className={`${accountControlClass} min-h-24 py-2`} />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button name="intent" value="save" className={accountButtonClass}><Save aria-hidden="true" className="size-4" /> Save translation</button>
                    {verse.is_edited ? <button name="intent" value="reset" formNoValidate className={control}><RotateCcw aria-hidden="true" className="size-4" /> Reset to base English</button> : null}
                  </div>
                </form>
              </details>
            ) : null}
          </li>
        ))}
      </ol>
    </main>
  );
}
