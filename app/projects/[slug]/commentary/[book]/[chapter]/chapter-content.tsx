import type { ReaderChapter, VerseHighlight } from "@/lib/reader-types";
import type { IntroductionPanelData, ReaderSelection } from "./studio-shell";
import { introductionTabs, parshahNames } from "@/lib/introduction-scope";
import { deleteIntro, moveIntro } from "./introductions/actions";
import { introHref, introList, legacyIntroFallback, fitsScope } from "./introductions/data";
import { projectResumeCookie } from "@/lib/project-resume";
import { projectPassageHref } from "@/lib/project-passage";
import { parseVerseQuery } from "@/lib/reader-types";
import { ArrowDown, ArrowUp, Check, ChevronDown, FilePenLine, MessageCircle, Pencil, RotateCcw, Save, Send, Trash2, UserRound } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass, ProfileInitials } from "@/app/components/account-fields";
import { Fragment, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { commentaryDocument, type CommentaryNode } from "@/lib/commentary-document";
import { parseReference } from "@/lib/references";
import { loadChapter } from "@/lib/scripture";
import { CommentaryOrder } from "./commentary-order";
import { CommentaryCard } from "./commentary-card";
import { ReferencePreview } from "./reference-preview";
import { writeCommentary } from "./actions";
import { StudioActionForm, StudioEditor } from "./studio-editor";
import { mutateStudio, type StudioResult } from "./studio-actions";
import { commentaryReaderContext, type CommentaryRoute } from "./context";

type Footnote = { sort_order: number; body: string };
type Reply = { id: number; author_id: string; body: string; created_at: string; resolved_at: string | null };
type Entry = { id: number; author_id: string; project_commentary_discussions: Reply[]; verse_id: number; end_verse_id: number | null; kind: string; title: string | null; body: string; body_doc: CommentaryNode | null; commentary_footnotes: Footnote[] };
type Introduction = { title?: string; body: string; body_doc: CommentaryNode | null };
const control = accountSecondaryButtonClass;
const menuRow = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-45";
const replyControl = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring";
const summary = `${control} w-fit max-w-full cursor-pointer list-none py-2 text-left [&::-webkit-details-marker]:hidden`;
const ascending = (a: Footnote, b: Footnote) => a.sort_order - b.sort_order;

function Text({ text, anchor, notes, project }: { text: string; anchor: string; notes: Footnote[]; project: string }) {
  const chunks = text.split(/(\{\{fn:\d+\}\})/g);
  return chunks.map((chunk, index) => {
    const marker = /^\{\{fn:(\d+)\}\}$/.exec(chunk);
    if (marker && notes.some((note) => note.sort_order === Number(marker[1]))) {
      return <FootnoteMarker key={index} anchor={anchor} number={Number(marker[1])} />;
    }
    if (marker) return <span key={index} className="rounded bg-surface-elevated px-1 font-mono text-sm">{`{${marker[1]}}`}</span>;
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
        segments.push(<ReferencePreview key={position} reference={ref} href={projectPassageHref(project, ref.slug, ref.chapter ?? 1, ref.verseStart ?? undefined)}>{chunk.slice(position, match.index + match[0].length)}</ReferencePreview>);
        cursor = match.index + match[0].length;
        break;
      }
    }
    segments.push(chunk.slice(cursor));
    return <Fragment key={index}>{segments}</Fragment>;
  });
}

function Rich({ node, anchor, notes = [], project }: { node: CommentaryNode; anchor: string; notes?: Footnote[]; project: string }) {
  if (node.type === "text") {
    let value: ReactNode = <Text text={node.text ?? ""} anchor={anchor} notes={notes} project={project} />;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") value = <strong>{value}</strong>;
      if (mark.type === "italic") value = <em>{value}</em>;
      if (mark.type === "underline") value = <u>{value}</u>;
    }
    return value;
  }
  const children = Array.isArray(node.content) ? node.content.map((child, i) => <Rich key={i} node={child} anchor={anchor} notes={notes} project={project} />) : null;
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

function Intro({ intro, action, kind, label, section, canEdit, project }: { intro: Introduction | null; action: Action; kind: string; label: string; section?: string; canEdit: boolean; project: string }) {
  return <div>
    {intro && <section className="space-y-2 rounded border border-border-subtle p-3">
      <h2 className="font-semibold">{intro.title || label}</h2>
      <Rich node={intro.body_doc ?? commentaryDocument(intro.body)} anchor={kind} project={project} />
    </section>}
    {canEdit && <Editor action={action} kind={kind} label={`${intro ? "Edit" : "Add"} ${label.toLowerCase()}`} section={section} title={intro?.title} body={intro?.body} />}
  </div>;
}

function FootnoteMarker({ anchor, number }: { anchor: string; number: number }) {
  return <a href={`#${anchor}-fn-${number}`} aria-label={`Footnote ${number}`}
    className="mx-0.5 whitespace-nowrap rounded bg-surface-elevated px-1 font-mono text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring">{`{${number}}`}</a>;
}

function Avatar({ id, me, initials }: { id: string; me: string; initials?: string }) {
  return <div className="flex items-center gap-2 text-xs font-semibold text-fg-secondary">
    {initials ? <ProfileInitials initials={initials} /> :
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-surface-elevated"><UserRound className="size-4" aria-hidden="true" /></span>}
    <span>{id === me ? "You" : "Project collaborator"}</span>
  </div>;
}

type StudioAction = (form: FormData) => Promise<StudioResult>;
function StudioFields({ verse, entry, op }: { verse: number; entry: number; op: string }) {
  return <>
    <input type="hidden" name="op" value={op} /><input type="hidden" name="verse" value={verse} />
    <input type="hidden" name="entry" value={entry} />
  </>;
}

function ReplyCard({ action, reply, commentary, verse, me, isOwner, initials }:
  { action: StudioAction; reply: Reply; commentary: Entry; verse: number; me: string; isOwner: boolean; initials?: string }) {
  const canEdit = reply.author_id === me;
  const canDelete = canEdit || isOwner;
  const canResolve = commentary.author_id === me;
  const posted = reply.created_at && new Date(reply.created_at);
  return <li className="grid min-w-0 gap-1 border-b border-border-subtle py-2 last:border-b-0">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Avatar id={reply.author_id} me={me} initials={initials} />
      {posted && Number.isFinite(posted.getTime()) && <time dateTime={reply.created_at} className="text-xs text-fg-secondary">· {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(posted)}</time>}
      {reply.resolved_at && <span className="inline-flex items-center gap-1 text-xs font-semibold text-fg-secondary">
        <Check aria-hidden="true" className="size-4 text-status-confirm" /> Resolved
      </span>}
    </div>
    <div className="ms-10 grid min-w-0 gap-1">
      <p className="whitespace-pre-wrap wrap-anywhere text-sm">{reply.body}</p>
      {(canEdit || canDelete || canResolve) && <div className="flex min-w-0 flex-wrap items-start gap-1">
        {canEdit && <details className="max-w-full">
          <summary className={`${replyControl} cursor-pointer list-none [&::-webkit-details-marker]:hidden`} aria-label="Edit reply" title="Edit reply"><Pencil aria-hidden="true" className="size-4" /></summary>
          <StudioActionForm action={action} closeOnSave>
            <StudioFields verse={verse} entry={commentary.id} op="edit-reply" />
            <input type="hidden" name="reply" value={reply.id} />
            <label className="grid gap-1 text-sm">Reply text<textarea name="comment" aria-label="Reply text" rows={3} required maxLength={4000}
              defaultValue={reply.body} className={`${accountControlClass} py-2`} /></label>
            <button className={`${accountButtonClass} w-fit`} type="submit"><Save aria-hidden="true" className="size-4" /> Save reply</button>
          </StudioActionForm>
        </details>}
        {canResolve && <StudioActionForm action={action}>
          <StudioFields verse={verse} entry={commentary.id} op="resolve-reply" />
          <input type="hidden" name="reply" value={reply.id} />
          <input type="hidden" name="resolution" value={reply.resolved_at ? "reopen" : "resolve"} />
          <button type="submit" className={replyControl} aria-label={reply.resolved_at ? "Reopen reply" : "Resolve reply"} title={reply.resolved_at ? "Reopen reply" : "Resolve reply"}>
            {reply.resolved_at ? <RotateCcw aria-hidden="true" className="size-4" /> : <Check aria-hidden="true" className="size-4" />}
          </button>
        </StudioActionForm>}
        {canDelete && <StudioActionForm action={action} confirm="Delete this reply?">
          <StudioFields verse={verse} entry={commentary.id} op="delete-reply" />
          <input type="hidden" name="reply" value={reply.id} />
          <button type="submit" className={replyControl} aria-label="Delete reply" title="Delete reply"><Trash2 aria-hidden="true" className="size-4" /></button>
        </StudioActionForm>}
      </div>}
    </div>
  </li>;
}

function Footnotes({ notes, anchor }: { notes: Footnote[]; anchor: string }) {
  if (!notes.length) return null;
  return <ol aria-label="Footnotes" className="space-y-1 text-sm text-fg-secondary">{[...notes].sort(ascending).map((note) =>
    <li key={note.sort_order} id={`${anchor}-fn-${note.sort_order}`} className="scroll-mt-24 break-words"><span className="rounded bg-surface-elevated px-1 font-mono font-semibold">{`{${note.sort_order}}`}</span> {note.body}</li>
  )}</ol>;
}

export type ChapterQuery = { error?:string; edit?:string; verse?:string; v?:string; intro?:string };
type ChapterContent = {
  chapter:ReaderChapter;highlight:VerseHighlight|null;selection:ReaderSelection|null;
  panels:Record<string,ReactNode>;english:Record<string,ReactNode>;verseStart:Record<string,ReactNode>;
  introductionPanel?:IntroductionPanelData;fallbackIntro?:ReactNode;notice:string|null;cookie:string;
};
export async function loadProjectChapterContent(route:CommentaryRoute, query:ChapterQuery={}):Promise<ChapterContent> {
  const { error, edit, verse: requestedVerse, v, intro: introScope } = query;
  const { supabase, user, project, book, chapter, catalog, number, canEdit, isOwner } = await commentaryReaderContext(route);
  const loaded = await loadChapter(catalog.osis, number);
  if (!loaded) notFound();
  if (!book || !chapter) {
    const highlight = parseVerseQuery(v);
    const initial = loaded.verses.find(row => row.number === highlight?.start);
    const selection = initial ? { id: initial.osisId, book: loaded.slug, chapter: number, verse: initial.number, title: loaded.title } : null;
    const panels = Object.fromEntries(loaded.verses.map(row => [row.osisId,
      <p key={row.osisId} className="text-sm text-fg-secondary">Commentary and translation editing are not available for this chapter yet.</p>,
    ]));
    return {chapter:loaded,highlight,selection,panels,english:{},verseStart:{},
      introductionPanel:undefined,fallbackIntro:undefined,notice:error??null,cookie:projectResumeCookie(user.id)};

  }
  const notesForm = writeCommentary.bind(null, route);
  const studio = mutateStudio.bind(null, route);
  const names = parshahNames(catalog.osis,number);
  const [{ data: verseRows }, sections] = await Promise.all([
    supabase.from("verses").select("id,osis_id,number").eq("chapter_id", chapter.id),
    names.length ? supabase.from("sections").select("id,title").eq("work_id", book.work_id).eq("kind", "parashah").in("title", names) : null,
  ]);
  const tabs=introductionTabs(catalog.osis,loaded.title,book.id,chapter.id,
    [...(sections?.data??[])].sort((a,b)=>names.indexOf(a.title)-names.indexOf(b.title)));
  const articles=await introList(supabase,project.id,tabs);
  const fallback=legacyIntroFallback(articles.error?.code);
  const [projectIntro,bookIntro,chapterIntro]=fallback ? await Promise.all([
    supabase.from("project_introductions").select("body,body_doc").eq("project_id",project.id).maybeSingle(),
    supabase.from("book_introductions").select("title,body,body_doc").eq("project_id",project.id).eq("book_id",book.id).maybeSingle(),
    supabase.from("chapter_introductions").select("body,body_doc").eq("project_id",project.id).eq("chapter_id",chapter.id).maybeSingle(),
  ]) : [];
  const ids = new Map((verseRows ?? []).map((row) => [row.osis_id, row.id]));
  const verseIds = [...ids.values()];
  const sectionIds = (sections?.data ?? []).map(({ id }) => id);
  const [comments, translations, translationsNotes, portions, profiles] = await Promise.all([
    verseIds.length ? supabase.from("commentaries").select("id,author_id,verse_id,end_verse_id,kind,title,body,body_doc,commentary_footnotes(sort_order,body),project_commentary_discussions(id,author_id,body,created_at,resolved_at)").eq("project_id", project.id).in("verse_id", verseIds).order("sort_order").order("id") : null,
    verseIds.length ? supabase.from("project_verse_translations").select("verse_id,body,is_edited").eq("project_id", project.id).in("verse_id", verseIds) : null,
    verseIds.length ? supabase.from("project_verse_translation_footnotes").select("verse_id,sort_order,body").eq("project_id", project.id).in("verse_id", verseIds) : null,
    fallback && sectionIds.length ? supabase.from("parashah_introductions").select("section_id,body,body_doc").eq("project_id", project.id).in("section_id", sectionIds) : null,
    supabase.rpc("studio_member_icons", { p_project: project.id }),
  ]);
  const loadedError = [projectIntro, bookIntro, chapterIntro, comments, translations, translationsNotes, portions].some((result) => result?.error) || (articles.error && !fallback);
  const avatarIds = new Map<string, string>((profiles.data ?? []).map((profile: { user_id: string; initials: string }) => [profile.user_id, profile.initials]));
  const panels: Record<string, ReactNode> = {};
  const englishNodes: Record<string, ReactNode> = {};
  const verseStart: Record<string, ReactNode> = {};
  for (const verse of loaded.verses) {
    const verseId = ids.get(verse.osisId) as number | undefined;
    const notes = (translationsNotes?.data ?? []).filter((note) => note.verse_id === verseId);
    const projectEnglish = (translations?.data ?? []).find((entry) => entry.verse_id === verseId);
    const english = projectEnglish?.is_edited ? projectEnglish.body : verse.translation;
    const remaining = notes.filter((note) => !english.includes(`{{fn:${note.sort_order}}}`));
    const section = sections?.data?.find((row) => row.title === verse.parashah);
    const portion = portions?.data?.find((row) => row.section_id === section?.id) ?? null;
    const entries = ((comments?.data ?? []) as unknown as Entry[]).filter((entry) => entry.verse_id === verseId);
    panels[verse.osisId] = <>
      <h2 className="font-display text-xl font-semibold">{loaded.title} {number}:{verse.number}</h2>
      {!entries.length && <p className="text-sm text-fg-secondary">No commentary on this verse yet.</p>}
      {canEdit && verseId && <StudioEditor key={`new-${verseId}`} action={studio} op="commentary" verse={verseId} footnotes={[]} label="Add commentary" />}
      {verseId && entries.length > 0 && <CommentaryOrder verse={verseId} canEdit={canEdit} action={studio} items={entries.map((entry, index) => {
        const replies = [...(entry.project_commentary_discussions ?? [])].sort((a, b) => a.id - b.id);
        const doc = entry.body_doc ?? commentaryDocument(entry.body);
        const anchor = `commentary-${entry.id}`;
        return { id: entry.id, content: <CommentaryCard orderId={entry.id} id={anchor}
          avatar={<Avatar id={entry.author_id} me={user.id} initials={avatarIds.get(entry.author_id)} />}
          heading={<h3 className="wrap-anywhere font-semibold">{entry.title || "Commentary"}
            {entry.end_verse_id != null && <span className="text-sm text-fg-secondary"> · Verses {verse.number}–{verseRows?.find(row => row.id === entry.end_verse_id)?.number ?? verse.number}</span>}
          </h3>}
          body={<><Rich node={doc} anchor={anchor} notes={entry.commentary_footnotes} project={route.slug} />
            <Footnotes notes={entry.commentary_footnotes} anchor={anchor} /></>}
          editor={canEdit ? {
            action: studio, op: "commentary", verse: verseId, entry: entry.id, document: doc,
            title: entry.title ?? undefined, style: entry.kind, end: verseRows?.find(row => row.id === entry.end_verse_id)?.number,
            footnotes: entry.commentary_footnotes, label: "Edit commentary",
          } : undefined}
          actions={canEdit && <>
            {[-1, 1].map(delta => {
              if (delta < 0 ? index === 0 : index === entries.length - 1) return null;
              const label = delta < 0 ? "Move commentary up" : "Move commentary down";
              const Icon = delta < 0 ? ArrowUp : ArrowDown;
              return <StudioActionForm key={delta} action={studio}>
                <StudioFields verse={verseId} entry={entry.id} op="move" />
                <input type="hidden" name="delta" value={delta} />
                <button type="submit" className={menuRow}><Icon aria-hidden="true" className="size-4 shrink-0" /> {label}</button>
              </StudioActionForm>;
            })}
            <StudioActionForm action={studio} confirm="Delete this commentary and its replies?">
              <StudioFields verse={verseId} entry={entry.id} op="delete" />
              <button type="submit" className={menuRow}><Trash2 aria-hidden="true" className="size-4 shrink-0" /> Delete commentary</button>
            </StudioActionForm>
          </>}
          replies={<details className="group grid gap-2 border-t border-border-subtle pt-2">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-full px-2 text-sm text-fg-secondary-elevated hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden" aria-label={`Replies (${replies.length})`} title="Replies">
              <MessageCircle aria-hidden="true" className="size-4" /> <span aria-hidden="true">{replies.length}</span>
            </summary>
            {replies.length > 0 && <ul aria-label="Replies" className="mb-2 grid gap-1">
              {replies.map(reply => <ReplyCard key={reply.id} reply={reply} commentary={entry} action={studio}
                verse={verseId} me={user.id} isOwner={isOwner} initials={avatarIds.get(reply.author_id)} />)}
            </ul>}
            <StudioActionForm action={studio} reset className="mt-2">
              <StudioFields verse={verseId} entry={entry.id} op="comment" />
              <div className="grid min-w-0 gap-2">
                <label className="grid min-w-0 gap-1 text-sm font-medium">Write a reply
                  <textarea name="comment" rows={2} required maxLength={4000} className={`${accountControlClass} resize-y py-2`} />
                </label>
                <button type="submit" className={`${accountButtonClass} w-fit justify-self-end`}><Send aria-hidden="true" className="size-4" /> Post reply</button>
              </div>
            </StudioActionForm>
          </details>} /> };
      })} />}
    </>;
    const translation = <p lang="en" className="scripture-en whitespace-pre-wrap wrap-anywhere">
      <Text text={english} anchor={verse.osisId} notes={notes} project={route.slug} />
      {remaining.map(note => <FootnoteMarker key={note.sort_order} number={note.sort_order} anchor={verse.osisId} />)}
    </p>;
    verseStart[verse.osisId] = <>
      <span id={`verse-number-${verse.number}`} className="block scroll-mt-40" />
      {verseId && <span id={`verse-${verseId}`} className="block scroll-mt-40" />}
      {fallback && section && (portion || canEdit) && <Intro intro={portion} action={notesForm} kind="parashah" label={`${section.title} introduction`} section={section.title} canEdit={canEdit} project={route.slug} />}
    </>;
    englishNodes[verse.osisId] = <div className="grid min-w-0 gap-2">
      {canEdit && verseId ? <StudioEditor key={verseId} action={studio} op="translation" verse={verseId}
        value={english} footnotes={notes} edited={projectEnglish?.is_edited}
        open={edit === String(verseId) || (edit === "first" && loaded.verses[0]?.osisId === verse.osisId)}
        label={`Edit translation for verse ${verse.number}`}>
        {translation}
      </StudioEditor> : translation}
      <Footnotes notes={notes} anchor={verse.osisId} />
    </div>;
  }
  const parsed = parseVerseQuery(v);
  const initial = loaded.verses.find(row => parsed ? row.number === parsed.start : String(ids.get(row.osisId)) === (requestedVerse ?? edit));
  const selection = initial ? { id: initial.osisId, book: loaded.slug, chapter: number, verse: initial.number, title: loaded.title } : null;
  const panelTabs=tabs.map(tab=>({...tab,entries:tab.choices.map(choice=>({
    key:choice.key,title:choice.label,add:introHref(route,"new",choice.key),
    articles:(articles.data??[]).filter(item=>fitsScope(item,choice)).map((item,i)=>({
      id:item.id,title:item.title||`Untitled introduction ${i+1}`,href:introHref(route,item.id),preview:item.body.length>500?item.body.slice(0,500)+"…":item.body,
    })),
  }))}));
  const requested=tabs.some(tab=>tab.kind===introScope || tab.choices.some(choice=>choice.key===introScope))?introScope:undefined;
  const introductionPanel=!articles.error?{tabs:panelTabs,initial:requested,canEdit,move:moveIntro.bind(null,route),remove:deleteIntro.bind(null,route)}:undefined;
  const fallbackIntro=fallback ? <details className="group mb-5">
    <summary className={summary}><FilePenLine aria-hidden="true" className="size-4" /> Introductions <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" /></summary>
    <div className="grid gap-2 pt-2">
      <Intro intro={projectIntro?.data??null} action={notesForm} kind="project" label="Project introduction" canEdit={canEdit} project={route.slug} />
      <Intro intro={bookIntro?.data??null} action={notesForm} kind="book" label="Book introduction" canEdit={canEdit && number===1} project={route.slug} />
      <Intro intro={chapterIntro?.data??null} action={notesForm} kind="chapter" label="Chapter introduction" canEdit={canEdit} project={route.slug} />
    </div>
  </details>:undefined;
  return {chapter:loaded,highlight:parsed,selection,panels,english:englishNodes,verseStart,
    introductionPanel,fallbackIntro,notice:error||(loadedError?"Some project content could not be loaded.":null),cookie:projectResumeCookie(user.id)};
}
