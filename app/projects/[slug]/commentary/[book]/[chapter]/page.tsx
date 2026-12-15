import { StatusNotice } from "@/app/components/status-notice";
import { ChevronDown, FilePenLine, Languages, Save, Trash2 } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { Fragment, Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { commentaryDocument, type CommentaryNode } from "@/lib/commentary-document";
import { parseReference, referenceHref } from "@/lib/references";
import { loadChapter } from "@/lib/scripture";
import { ReferencePreview } from "./reference-preview";
import { writeCommentary } from "./actions";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "./context";

type Footnote = { sort_order: number; body: string };
type Entry = { id: number; verse_id: number; end_verse_id: number | null; kind: string; title: string | null; body: string; body_doc: CommentaryNode | null; commentary_footnotes: Footnote[] };
type Introduction = { title?: string; body: string; body_doc: CommentaryNode | null };
const control = accountSecondaryButtonClass;
const summary = `${control} w-fit max-w-full cursor-pointer list-none py-2 text-left [&::-webkit-details-marker]:hidden`;
const ascending = (a: Footnote, b: Footnote) => a.sort_order - b.sort_order;

function Text({ text, anchor, notes }: { text: string; anchor: string; notes: Footnote[] }) {
  const chunks = text.split(/(\{\{fn:\d+\}\})/g);
  return chunks.map((chunk, index) => {
    const marker = /^\{\{fn:(\d+)\}\}$/.exec(chunk);
    if (marker && notes.some((note) => note.sort_order === Number(marker[1]))) {
      return <sup key={index}><a href={`#${anchor}-fn-${Number(marker[1])}`} aria-label={`Footnote ${Number(marker[1])}`}>{Number(marker[1])}</a></sup>;
    }
    if (marker) return chunk;
    const segments: ReactNode[] = [];
    let cursor = 0;
    for (const match of chunk.matchAll(/(?:[1-3]\s*)?[\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+){0,2}\s+[\d\u05d0-\u05ea׳״]+:[\d\u05d0-\u05ea׳״]+(?:[-–][\d\u05d0-\u05ea׳״]+)?/gu)) {
      const words = match[0].split(/\s+/);
      for (let start = 0; start < words.length - 1; start++) {
        const candidate = words.slice(start).join(" ");
        const ref = parseReference(candidate);
        if (!ref?.verseStart) continue;
        const offset = match[0].lastIndexOf(words[start], match[0].length - candidate.length);
        const position = match.index + Math.max(offset, 0);
        segments.push(chunk.slice(cursor, position));
        segments.push(<ReferencePreview key={position} reference={ref} href={referenceHref(ref)}>{chunk.slice(position, match.index + match[0].length)}</ReferencePreview>);
        cursor = match.index + match[0].length;
        break;
      }
    }
    segments.push(chunk.slice(cursor));
    return <Fragment key={index}>{segments}</Fragment>;
  });
}

function Rich({ node, anchor, notes = [] }: { node: CommentaryNode; anchor: string; notes?: Footnote[] }) {
  if (node.type === "text") {
    let value: ReactNode = <Text text={node.text ?? ""} anchor={anchor} notes={notes} />;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") value = <strong>{value}</strong>;
      if (mark.type === "italic") value = <em>{value}</em>;
      if (mark.type === "underline") value = <u>{value}</u>;
    }
    return value;
  }
  const children = Array.isArray(node.content) ? node.content.map((child, i) => <Rich key={i} node={child} anchor={anchor} notes={notes} />) : null;
  if (node.type === "paragraph") return <p className="break-words">{children || <br />}</p>;
  if (node.type === "bulletList") return <ul className="list-disc space-y-1 ps-5">{children}</ul>;
  if (node.type === "listItem") return <li>{children}</li>;
  return <div className="space-y-2">{children}</div>;
}

type Action = (formData: FormData) => Promise<void>;
function Editor({ action, kind, osis, section, entry, order, style, title, body, label, end }: {
  action: Action; kind: string; osis?: string; section?: string; entry?: number; order?: number;
  style?: string; end?: number; title?: string; body?: string; label: string;
}) {
  const footnote = kind.endsWith("-footnote");
  return <details className={kind === "project" || kind === "book" || kind === "chapter" || kind === "parashah" ? "group hidden lg:block" : "group"}>
    <summary className={summary}>
      <FilePenLine aria-hidden="true" className="size-4 shrink-0" /> {label}
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
    </summary>
    <form action={action} className="mt-2 grid min-w-0 gap-2">
      <input type="hidden" name="kind" value={kind} />
      {osis && <input type="hidden" name="osis" value={osis} />}
      {section && <input type="hidden" name="section" value={section} />}
      {entry != null && <input type="hidden" name="id" value={entry} />}
      {kind === "commentary" && <label className="grid gap-1">Style
        <select className={accountControlClass} name="style" defaultValue={style ?? "lemma"}><option value="lemma">Lemma note</option><option value="note">Box note</option><option value="callout">Callout</option></select>
      </label>}
      {kind === "commentary" && <label className="grid gap-1">Passage end verse (optional, same chapter)
        <input type="number" min={1} className={accountControlClass} name="end" defaultValue={end} />
      </label>}
      {(kind === "commentary" || kind === "book") && <label className="grid gap-1">Title <input className={accountControlClass} name="title" defaultValue={title} maxLength={200} /></label>}
      {footnote && <label className="grid gap-1">Footnote number <input className={accountControlClass} type="number" name="order" defaultValue={order} readOnly={body != null} min={1} max={9999} required /></label>}
      <label className="grid gap-1">{footnote ? "Footnote" : "Text"}<textarea className={`${accountControlClass} min-h-24 py-2`} name="body" rows={3} maxLength={20000} defaultValue={body} required /></label>
      {!footnote && <p className="text-sm text-fg-secondary">Use **bold**, *italic*, __underline__, and start bullet lines with “- ”. Link a commentary footnote with {"{{fn:1}}"}.</p>}
      <div className="flex flex-wrap gap-2">
        <button className={accountButtonClass} type="submit"><Save aria-hidden="true" className="size-4" /> Save</button>
        {body != null && <button className={control} type="submit" formNoValidate name="operation" value="delete"><Trash2 aria-hidden="true" className="size-4" /> Delete</button>}
      </div>
    </form>
  </details>;
}

function Intro({ intro, action, kind, label, section, canEdit }: { intro: Introduction | null; action: Action; kind: string; label: string; section?: string; canEdit: boolean }) {
  return <div>
    {intro && <section className="space-y-2 rounded border border-border-subtle p-3">
      <h2 className="font-semibold">{intro.title || label}</h2>
      <Rich node={intro.body_doc ?? commentaryDocument(intro.body)} anchor={kind} />
    </section>}
    {canEdit && <Editor action={action} kind={kind} label={`${intro ? "Edit" : "Add"} ${label.toLowerCase()}`} section={section} title={intro?.title} body={intro?.body} />}
  </div>;
}

function Footnotes({ notes, anchor }: { notes: Footnote[]; anchor: string }) {
  if (!notes.length) return null;
  return <ol aria-label="Footnotes" className="space-y-1 text-sm text-fg-secondary">{[...notes].sort(ascending).map((note) =>
    <li key={note.sort_order} id={`${anchor}-fn-${note.sort_order}`} className="scroll-mt-24 break-words"><span className="font-semibold">{note.sort_order}.</span> {note.body}</li>
  )}</ol>;
}

export default function ProjectCommentaryPage(props: { params: Promise<CommentaryRoute>; searchParams: Promise<{ error?: string }> }) {
  return <Suspense fallback={<main aria-busy="true"><ReaderSkeleton /></main>}><ProjectCommentary {...props} /></Suspense>;
}

async function ProjectCommentary({ params, searchParams }: { params: Promise<CommentaryRoute>; searchParams: Promise<{ error?: string }> }) {
  const route = await params;
  const { error } = await searchParams;
  const { supabase, project, book, chapter, catalog, number, canEdit } = await commentaryContext(route);
  const loaded = await loadChapter(catalog.osis, number, [catalog.slug]);
  if (!loaded) notFound();
  const notesForm = writeCommentary.bind(null, route);
  const names = loaded.verses.flatMap((verse) => verse.parashah ? [verse.parashah] : []);
  const [{ data: verseRows }, projectIntro, bookIntro, chapterIntro, sections] = await Promise.all([
    supabase.from("verses").select("id,osis_id,number").eq("chapter_id", chapter.id),
    supabase.from("project_introductions").select("body,body_doc").eq("project_id", project.id).maybeSingle(),
    number === 1 ? supabase.from("book_introductions").select("title,body,body_doc").eq("project_id", project.id).eq("book_id", book.id).maybeSingle() : null,
    supabase.from("chapter_introductions").select("body,body_doc").eq("project_id", project.id).eq("chapter_id", chapter.id).maybeSingle(),
    names.length ? supabase.from("sections").select("id,title").eq("work_id", book.work_id).eq("kind", "parashah").in("title", names) : null,
  ]);
  const ids = new Map((verseRows ?? []).map((row) => [row.osis_id, row.id]));
  const verseIds = [...ids.values()];
  const sectionIds = (sections?.data ?? []).map(({ id }) => id);
  const [comments, translations, translationsNotes, portions] = await Promise.all([
    verseIds.length ? supabase.from("commentaries").select("id,verse_id,end_verse_id,kind,title,body,body_doc,commentary_footnotes(sort_order,body)").eq("project_id", project.id).in("verse_id", verseIds).order("sort_order").order("id") : null,
    verseIds.length ? supabase.from("project_verse_translations").select("verse_id,body").eq("project_id", project.id).in("verse_id", verseIds) : null,
    verseIds.length ? supabase.from("project_verse_translation_footnotes").select("verse_id,sort_order,body").eq("project_id", project.id).in("verse_id", verseIds) : null,
    sectionIds.length ? supabase.from("parashah_introductions").select("section_id,body,body_doc").eq("project_id", project.id).in("section_id", sectionIds) : null,
  ]);
  const loadedError = [projectIntro, bookIntro, chapterIntro, comments, translations, translationsNotes, portions].some((result) => result?.error);
  return <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:px-6">
    <Link href={`/projects/${route.slug}`} className="inline-flex min-h-11 items-center underline">{project.title}</Link>
    <h1 className="font-display text-2xl font-semibold">{loaded.title} {number} commentary</h1>
    <nav aria-label="Chapters" className="flex flex-wrap gap-5">
      {loaded.prev && <Link className={control} href={commentaryHref({ ...route, book: loaded.prev.slug, chapter: String(loaded.prev.chapter) })}>Previous chapter</Link>}
      {loaded.next && <Link className={control} href={commentaryHref({ ...route, book: loaded.next.slug, chapter: String(loaded.next.chapter) })}>Next chapter</Link>}
      <Link className={control} href={`/read/${loaded.slug}/${number}`}>Open public reader</Link>
    </nav>
    {(error || loadedError) && <StatusNotice tone={error ? "error" : "warning"}>{error || "Some project content could not be loaded."}</StatusNotice>}
    <Intro intro={projectIntro.data} action={notesForm} kind="project" label="Project introduction" canEdit={canEdit} />
    {number === 1 && <Intro intro={bookIntro?.data ?? null} action={notesForm} kind="book" label="Book introduction" canEdit={canEdit} />}
    <Intro intro={chapterIntro.data} action={notesForm} kind="chapter" label="Chapter introduction" canEdit={canEdit} />
    {loaded.verses.map((verse) => {
      const verseId = ids.get(verse.osisId);
      const notes = (translationsNotes?.data ?? []).filter((note) => note.verse_id === verseId);
      const english = (translations?.data ?? []).find((entry) => entry.verse_id === verseId)?.body ?? verse.translation;
      const remaining = notes.filter((note) => !english.includes(`{{fn:${note.sort_order}}}`));
      const section = sections?.data?.find((row) => row.title === verse.parashah);
      const portion = portions?.data?.find((row) => row.section_id === section?.id) ?? null;
      return <article key={verse.osisId} id={verse.osisId} className="scroll-mt-24 space-y-3 border-t border-border-subtle py-4">
        {section && <Intro intro={portion} action={notesForm} kind="parashah" label={`${section.title} introduction`} section={section.title} canEdit={canEdit} />}
        <h2 className="text-sm font-semibold">Verse {verse.number}</h2>
        {verse.original && <p lang={loaded.direction === "rtl" ? "he" : "grc"} dir={loaded.direction} className={loaded.direction === "rtl" ? "scripture-he break-words" : "scripture-grc break-words"}>{verse.original}</p>}
        <p className="scripture-en break-words"><Text text={english} anchor={verse.osisId} notes={notes} />{remaining.map((note) => <sup key={note.sort_order}> <a aria-label={`Footnote ${note.sort_order}`} href={`#${verse.osisId}-fn-${note.sort_order}`}>{note.sort_order}</a></sup>)}</p>
        <Footnotes notes={notes} anchor={verse.osisId} />
        {canEdit && verseId && (
          <Link className={control} href={`/projects/${encodeURIComponent(route.slug)}/english/${loaded.slug}/${number}?edit=${verseId}#verse-${verseId}`}>
            <Languages aria-hidden="true" className="size-4 shrink-0" /> Edit translation
          </Link>
        )}
        {canEdit && verseId && [...notes, null].map((note) => <Editor key={note?.sort_order ?? "new"} action={notesForm} kind="translation-footnote" osis={verse.osisId} order={note?.sort_order} body={note?.body} label={note ? `Edit translation footnote ${note.sort_order}` : "Add translation footnote"} />)}
        {((comments?.data ?? []) as Entry[]).filter((entry) => entry.verse_id === verseId).map((entry) => <section key={entry.id} className="space-y-2 rounded border border-border-subtle p-3">
          <h3 className="font-semibold">{entry.title || "Commentary"}{entry.end_verse_id != null && <span className="text-sm text-fg-secondary"> · Verses {verse.number}–{verseRows?.find((row) => row.id === entry.end_verse_id)?.number ?? verse.number}</span>}</h3>
          <Rich node={entry.body_doc ?? commentaryDocument(entry.body)} anchor={`commentary-${entry.id}`} notes={entry.commentary_footnotes} />
          <Footnotes notes={entry.commentary_footnotes} anchor={`commentary-${entry.id}`} />
          {canEdit && <><Editor action={notesForm} kind="commentary" osis={verse.osisId} entry={entry.id} style={entry.kind} end={verseRows?.find((row) => row.id === entry.end_verse_id)?.number} title={entry.title ?? undefined} body={entry.body} label="Edit commentary" />
            {[...entry.commentary_footnotes, null].map((note) => <Editor key={note?.sort_order ?? "new"} action={notesForm} kind="commentary-footnote" osis={verse.osisId} entry={entry.id} order={note?.sort_order} body={note?.body} label={note ? `Edit commentary footnote ${note.sort_order}` : "Add commentary footnote"} />)}</>}
        </section>)}
        {canEdit && verseId && <Editor action={notesForm} kind="commentary" osis={verse.osisId} label="Add commentary" />}
      </article>;
    })}
  </main>;
}
