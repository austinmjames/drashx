import Link from "next/link";
import { Fragment, Suspense } from "react";
import { bookPageAccess } from "./access";
import { changeBookPages } from "./actions";
import { formatBookPage, pageKinds, type BookNode } from "@/lib/project-pages";
import { findCatalogBook } from "@/lib/scripture";
import { BookPagesLoading } from "./skeleton";
import { DraggablePage } from "./draggable-page";
import { ConfirmDelete } from "./confirm-delete";

type Note = { sort_order: number; body: string };
type Page = {
  id: number; section: "front" | "back"; title: string; kind: keyof typeof pageKinds;
  content: BookNode; include_in_export: boolean; start_on_recto: boolean; project_page_footnotes: Note[];
};
const button = "inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-border-control px-3 py-1.5 text-sm";
const field = "w-full min-w-0 rounded border border-border-control bg-canvas p-2";

function RenderNode({ node, page }: { node: BookNode; page: Page }) {
  const children = node.content?.map((child, index) => <RenderNode key={index} node={child} page={page} />);
  if (node.type === "text") {
    return (node.marks ?? []).reduce<React.ReactNode>((text, mark) => {
      if (mark.type === "bold") return <strong>{text}</strong>;
      if (mark.type === "italic") return <em>{text}</em>;
      if (mark.type === "underline") return <u>{text}</u>;
      if (mark.type === "language" && mark.attrs?.lang === "he") return <span lang="he" dir="rtl">{text}</span>;
      if (mark.type === "language" && mark.attrs?.lang === "grc") return <span lang="grc" dir="ltr">{text}</span>;
      return text;
    }, (node.text ?? "").split(/(\{\{fn:[1-9]\d*\}\})/).map((chunk, index) => {
      const number = Number(chunk.match(/^\{\{fn:(\d+)\}\}$/)?.[1]);
      return page.project_page_footnotes.some((note) => note.sort_order === number)
        ? <sup key={index}><a href={`#page-${page.id}-note-${number}`} className="underline" aria-label={`Footnote ${number}`}>{number}</a></sup>
        : chunk;
    }));
  }
  switch (node.type) {
    case "heading": return node.attrs?.level === 3 ? <h5 className="font-semibold">{children}</h5> : <h4 className="text-lg font-semibold">{children}</h4>;
    case "paragraph": return <p className="whitespace-pre-wrap" dir={node.attrs?.dir === "rtl" ? "rtl" : undefined}>{children}</p>;
    case "blockquote": return <blockquote className="border-s-2 border-border-control ps-4">{children}</blockquote>;
    case "bulletList": return <ul className="list-disc ps-6">{children}</ul>;
    case "orderedList": return <ol className="list-decimal ps-6">{children}</ol>;
    case "listItem": return <li>{children}</li>;
    default: return <Fragment>{children}</Fragment>;
  }
}

function Editor({ action, page, section }: {
  action: (form: FormData) => Promise<void>; page?: Page; section: string;
}) {
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="action" value="save" />
      {page && <input type="hidden" name="id" value={page.id} />}
      <label>Title<input name="title" maxLength={160} required defaultValue={page?.title} className={field} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Page type<select name="kind" defaultValue={page?.kind ?? (section === "back" ? "appendix" : "title")} className={field}>
          {Object.entries(pageKinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Section<select name="section" defaultValue={section} className={field}>
          <option value="front">Front matter</option><option value="back">Back matter</option>
        </select></label>
      </div>
      <label>Page text<textarea name="body" maxLength={50000} rows={8} className={field}
        defaultValue={page ? formatBookPage(page.content) : ""} /></label>
      <p className="break-words text-sm text-fg-secondary">
        Formatting: ## or ### for headings, **bold**, *italic*, __underline__, - for bullets,
        1. for numbered items, &gt; for quotes, [rtl] before a right-to-left paragraph, [he:…] or [grc:…] for language runs.
      </p>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="include" defaultChecked={page?.include_in_export ?? true} /> Include in export</label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="recto" defaultChecked={page?.start_on_recto ?? true} /> Start on a right-hand page</label>
      <button className={button + " justify-self-start"}>{page ? "Save changes" : "Add page"}</button>
    </form>
  );
}

async function BookPages({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const { error: actionError } = await searchParams;
  const { project, supabase, canEdit } = await bookPageAccess(slug);
  const { data: rows, error } = await supabase.from("project_pages")
    .select("id,section,title,kind,content,include_in_export,start_on_recto,project_page_footnotes(sort_order,body)")
    .eq("project_id", project.id).order("position").order("id");
  const { data: projectBooks, error: booksError } = await supabase.from("project_books")
    .select("books!inner(osis_code,title,sort_order)").eq("project_id", project.id);
  type ProjectBook = { osis_code: string; title: string; sort_order: number };
  const books = ((projectBooks ?? []) as unknown as { books: ProjectBook }[])
    .map(({ books: book }) => ({ ...book, catalog: findCatalogBook(book.osis_code) }))
    .sort((a, b) => a.sort_order - b.sort_order || a.osis_code.localeCompare(b.osis_code));
  const action = changeBookPages.bind(null, slug);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <header>
        <Link href={`/projects/${slug}`} className="inline-flex min-h-11 items-center underline">Back to project</Link>
        <h1 className="text-2xl font-semibold">Book pages</h1>
        <p className="break-words text-fg-secondary">{project.title}</p>
      </header>
      <nav aria-label="Book sections" className="flex flex-wrap gap-2">
        <a className={button} href="#front-matter">Front matter</a>
        <a className={button} href="#scripture">Scripture</a>
        <a className={button} href="#back-matter">Back matter</a>
      </nav>
      {actionError && <p role="alert">{actionError === "access" ? "You don’t have edit access." :
        actionError === "notes" ? "Use a different positive number for each footnote, followed by a colon and the note." : actionError === "invalid" ? "Check the page title, type, and section." : "The page change couldn’t be saved."}</p>}
      {error ? <p role="alert">Book pages couldn’t be loaded.</p> : (["front", "back"] as const).map((section) => {
        const pages = ((rows ?? []) as Page[]).filter((page) => page.section === section);
        return <Fragment key={section}>
        {section === "back" && <section id="scripture" className="grid scroll-mt-20 gap-4">
          <h2 className="text-xl font-semibold">Scripture</h2>
          {booksError ? <p role="alert">Project books couldn’t be loaded.</p> :
            books.length ? <ul className="grid gap-3">
              {books.map(({ osis_code, title, catalog }) => <li key={osis_code} className="rounded border border-border-subtle p-3">
                {catalog?.chapters.length ? <details>
                  <summary className="min-h-11 cursor-pointer py-2">{title} chapters</summary>
                  <ol className="flex flex-wrap gap-2" aria-label={`${title} chapters`}>
                    {catalog.chapters.map((chapter) => <li key={chapter}>
                      <Link href={`/read/${catalog.slug}/${chapter}`} aria-label={`Read ${title} chapter ${chapter}`} className={button}>{chapter}</Link>
                    </li>)}
                  </ol>
                </details> : <p>{title} <span className="text-fg-secondary">· Text not available in the reader</span></p>}
              </li>)}
            </ul> : <p className="text-fg-secondary">No books in this project yet.</p>}
        </section>}
        <section id={`${section}-matter`} className="grid scroll-mt-20 gap-4">
          <h2 className="text-xl font-semibold">{section === "front" ? "Front matter" : "Back matter"}</h2>
          {!pages.length && <p className="text-fg-secondary">No pages yet.</p>}
          <ol className="grid gap-4">
            {pages.map((page, index) => {
              const notes = [...page.project_page_footnotes].sort((a, b) => a.sort_order - b.sort_order);
              return <DraggablePage key={page.id} id={page.id} section={section} draggable={canEdit} action={action}>
              <article className="grid min-w-0 gap-3 break-words">
                <h3 className="text-xl font-semibold">{page.title}</h3>
                <p className="text-sm text-fg-secondary">{pageKinds[page.kind]}{!page.include_in_export && " · Not included in export"}</p>
                <RenderNode node={page.content} page={page} />
                {notes.length > 0 && <ol aria-label="Footnotes" className="list-decimal border-t border-border-subtle pt-3 ps-6 text-sm">
                  {notes.map((note) => <li key={note.sort_order} id={`page-${page.id}-note-${note.sort_order}`} value={note.sort_order}>{note.body}</li>)}
                </ol>}
              </article>
              {canEdit && <>
                <form action={action} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={page.id} />
                  <button className={button} disabled={index === 0} name="action" value="up" aria-label={`Move ${page.title} up`}>Move up</button>
                  <button className={button} disabled={index === pages.length - 1} name="action" value="down" aria-label={`Move ${page.title} down`}>Move down</button>
                  <ConfirmDelete title={page.title} className={button} />
                </form>
                <details>
                  <summary className="min-h-11 cursor-pointer py-2">Edit page</summary>
                  <Editor action={action} page={page} section={section} />
                </details>
                <details>
                  <summary className="min-h-11 cursor-pointer py-2">Edit footnotes</summary>
                  <form action={action} className="grid gap-3">
                    <input type="hidden" name="id" value={page.id} />
                    <input type="hidden" name="action" value="footnotes" />
                    <label>Footnotes<textarea name="notes" rows={4} maxLength={25000} className={field}
                      defaultValue={notes.map((note) => `${note.sort_order}: ${note.body.replace(/\s*\n\s*/g, " ")}`).join("\n")} /></label>
                    <p className="text-sm text-fg-secondary">Use one note per line, like 1: Note text. Add {"{{fn:1}}"} to the page text where the footnote should appear.</p>
                    <button className={button + " justify-self-start"}>Save footnotes</button>
                  </form>
                </details>
              </>}
            </DraggablePage>; })}
          </ol>
          {canEdit && <details className="rounded border border-border-subtle p-4">
            <summary className="min-h-11 cursor-pointer py-2">Add {section === "front" ? "front" : "back"} matter page</summary>
            <Editor action={action} section={section} />
          </details>}
        </section></Fragment>;
      })}
    </main>
  );
}

export default function Page(props: Parameters<typeof BookPages>[0]) {
  return <Suspense fallback={<BookPagesLoading />}><BookPages {...props} /></Suspense>;
}
