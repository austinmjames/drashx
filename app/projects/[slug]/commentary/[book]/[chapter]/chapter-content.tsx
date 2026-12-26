import { IconAction } from "@/app/components/icon-action";
import { translationEditingBlockedMessage } from "@/lib/project-translation-display";
import { FootnoteText } from "@/app/components/footnote-text";
import {namedComparisonChoice,namedComparisonCells} from "@/lib/named-translation-comparison";
import {readProjectTranslationFamilies} from "@/lib/project-translation-families-server";
import {reuseChoices} from "@/lib/project-translation-families";
import {readNamedProjectTranslations} from "@/lib/named-project-translations-server";
import { decodePublishedCommentaryLinks } from "@/lib/commentary-share-link";
import { siteUrl as canonicalSiteUrl } from "@/lib/site-url";
import {decodeManagedLinkShares,linkSharePath,linkShareReviewPath} from "@/lib/link-share";
import { workReviewPath,decodeManagedWorks } from "@/lib/public-work-publication";
import {IdentityCardTrigger} from "@/app/components/identity-card-provider";
import { enrichMentionCandidates,memberAvatars,memberNames } from "@/lib/collaboration-identity";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import type {Avatar} from "@/lib/avatar";
import { FormSelectMenu } from "@/app/components/select-menu";
import { createHash } from "node:crypto";
import {translationDraftAvailable} from "@/lib/translation-draft-feature";
import { CommentaryReply } from "./commentary-reply";
import { bundledEdition } from "@/lib/bundled-translation-editions";
import { projectTranslationBaseLabel, readProjectTranslationSettings, workingTranslation } from "@/lib/project-translation-base";
import { loadAccountShell } from "@/lib/account-shell";
import { readerBookName } from "@/lib/reader-names";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { ReplyThreadProvider, ThreadReplyComposer } from "./reply-thread-composer";
import { partitionReplyResolution } from "@/lib/reply-branch-resolution";
import { groupReplyThreads } from "@/lib/reply-thread";
import { projectReplyAvailability } from "@/lib/project-reply-availability";
import { nestedRepliesAvailable,replyBranchesAvailable } from "@/lib/reply-thread-feature";
import { parseMentionTargets, type MentionTarget } from "@/lib/personal-review";
import { projectVerseLabel, resolvesEnglishNumbering, type VerseNumbering } from "@/lib/verse-numbering";
import Link from "next/link";
import { findCommentaryArticles } from "./article-reference-actions";
import { parseArticleReference, projectArticleReferenceHref } from "@/lib/article-reference";
import { PublicVerseTranslation } from "@/app/components/public-translation-choice";
import type { ReaderChapter, VerseHighlight } from "@/lib/reader-types";
import type { IntroductionPanelData, ReaderSelection } from "./studio-shell";
import { introductionTabs, parshahNames } from "@/lib/introduction-scope";
import { deleteIntro, moveIntro } from "./introductions/actions";
import { introHref, introList, legacyIntroFallback, fitsScope } from "./introductions/data";
import { projectResumeCookie } from "@/lib/project-resume";
import { projectPassageHref } from "@/lib/project-passage";
import { parseVerseQuery } from "@/lib/reader-types";
import { ChevronDown, FileText, MessageCircle, Trash2, UserRound } from "lucide-react";
import { accountControlClass, accountSecondaryButtonClass, ProfileInitials } from "@/app/components/account-fields";
import { Fragment, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { canChangeProjectPost, canEditVersePost, canDeleteProjectCommentary, canReorderProjectCommentary } from "@/lib/project-post-access";
import type { projectAccessFor } from "@/lib/project-access";
import { commentaryDocument, type CommentaryNode } from "@/lib/commentary-document";
import { parseReference } from "@/lib/references";
import { loadChapter } from "@/lib/scripture";
import { CommentaryOrder } from "./commentary-order";
import { readCommentaryOrder } from "./order-read";
import { CommentaryBody } from "./commentary-body";
import { commentaryAuthorClass } from "@/app/components/commentary-card-frame";
import { CommentaryCard } from "./commentary-card";
import { ReferencePreview } from "./reference-preview";
import { writeCommentary } from "./actions";
import { projectSources } from "@/lib/project-sources";
import { projectToolsAvailable } from "@/lib/project-tools-server";
import { StudioEditor } from "./studio-editor";
import { mutateStudio, type StudioResult } from "./studio-actions";
import { commentaryReaderContext, type CommentaryRoute } from "./context";

type Footnote = { sort_order: number; body: string };
type Reply = { id: number; author_id: string; body: string; created_at: string; resolved_at: string | null; mention_targets?: unknown; reply_to_id?: number|null; thread_root_id?: number|null };
type Entry = { id: number; author_id: string; project_commentary_discussions: Reply[]; verse_id: number; end_verse_id: number | null; kind: string; title: string | null; body: string; body_doc: CommentaryNode | null; commentary_footnotes: Footnote[] };
type Introduction = { title?: string; body: string; body_doc: CommentaryNode | null };
const control = accountSecondaryButtonClass;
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
  if (node.type === "articleReference") {
    const reference = parseArticleReference(node.attrs);
    return reference ? <Link href={projectArticleReferenceHref(project, reference.articleId)} prefetch={false}
      className="font-medium text-md-primary underline decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{reference.label}</Link> : null;
  }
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

function commentaryExcerpt(node: CommentaryNode): string {
  if (node.type === "articleReference") return parseArticleReference(node.attrs)?.label ?? "";
  if (node.type === "text") return (node.text ?? "").replace(/\{\{fn:\d+\}\}/g, "");
  return (node.content ?? []).map(commentaryExcerpt).join(node.type === "paragraph" ? "" : " ");
}

type Action = (formData: FormData) => Promise<void>;
function Editor({ action, kind, osis, section, entry, order, style, title, body, label, end }: {
  action: Action; kind: string; osis?: string; section?: string; entry?: number; order?: number;
  style?: string; end?: number; title?: string; body?: string; label: string;
}) {
  const footnote = kind.endsWith("-footnote");
  return <details className={kind === "project" || kind === "book" || kind === "chapter" || kind === "parashah" ? "group hidden lg:block" : "group"}>
    <summary className={summary}>
      <FileText aria-hidden="true" className="size-4 shrink-0" /> {label}
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
    </summary>
    <form action={action} className="mt-2 grid min-w-0 gap-2">
      <input type="hidden" name="kind" value={kind} />
      {osis && <input type="hidden" name="osis" value={osis} />}
      {section && <input type="hidden" name="section" value={section} />}
      {entry != null && <input type="hidden" name="id" value={entry} />}
      {kind === "commentary" && <div className="grid gap-1"><span>Style</span>
        <FormSelectMenu label="Style" name="style" fullWidth initial={style??"lemma"} options={[{value:"lemma",label:"Lemma note"},{value:"note",label:"Box note"},{value:"callout",label:"Callout"}]}/>
      </div>}
      {kind === "commentary" && <label className="grid gap-1">Passage end verse (optional, same chapter)
        <input type="number" min={1} className={accountControlClass} name="end" defaultValue={end} />
      </label>}
      {(kind === "commentary" || kind === "book") && <label className="grid gap-1">Title <input className={accountControlClass} name="title" defaultValue={title} maxLength={200} /></label>}
      {footnote && <label className="grid gap-1">Footnote number <input className={accountControlClass} type="number" name="order" defaultValue={order} readOnly={body != null} min={1} max={9999} required /></label>}
      <label className="grid gap-1">{footnote ? "Footnote" : "Text"}<textarea className={`${accountControlClass} min-h-24 py-2`} name="body" rows={3} maxLength={20000} defaultValue={body} required /></label>
      {!footnote && <p className="text-sm text-fg-secondary">Use **bold**, *italic*, __underline__, and start bullet lines with “- ”. Link a commentary footnote with {"{{fn:1}}"}.</p>}
      <div className="flex flex-wrap gap-2">
        <IconAction action="save" label="Save" />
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

function Avatar({ id, me, initials, name, style, username }: { id: string; me: string; initials?: string; name?:string; style?:Avatar; username?:string }) {
  return <div className={`${commentaryAuthorClass} min-w-0`}>
    {style?<ProfileAvatar style={style}/>:initials ? <ProfileInitials initials={initials} /> :
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-surface-elevated"><UserRound className="size-4" aria-hidden="true" /></span>}
    <IdentityCardTrigger username={username} className="min-w-0"><span dir="auto" className="block min-w-0 truncate">{name??(id === me ? "You" : "Project collaborator")}</span></IdentityCardTrigger>
  </div>;
}

type StudioAction = (form: FormData) => Promise<StudioResult>;
function ReplyCard({ action, reply, commentary, verse, me, access, initials, name, style, mentionCandidates, threaded=false, parentLabel, nested=false, eligible=true,inherited=false }:
  { action: StudioAction; reply: Reply; commentary: Entry; verse: number; me: string; access: ReturnType<typeof projectAccessFor>; initials?: string; name?:string; style?:Avatar; mentionCandidates:readonly MentionTarget[]; threaded?:boolean; parentLabel?:string; nested?:boolean; eligible?:boolean;inherited?:boolean }) {

  const canEdit = canEditVersePost(access, reply.author_id, me);
  const canDelete = canChangeProjectPost(access, "delete_replies", reply.author_id, me);
  const canResolve = !inherited&&canChangeProjectPost(access, "resolve_replies", commentary.author_id, me);
  const posted = reply.created_at && new Date(reply.created_at);
  return <CommentaryReply avatar={<Avatar id={reply.author_id} me={me} initials={initials} name={name} style={style} username={mentionCandidates.find(x=>x.user_id===reply.author_id)?.label} />}
    time={posted && Number.isFinite(posted.getTime()) ? <time dateTime={reply.created_at} className="text-xs text-fg-secondary">· {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(posted)}</time> : undefined}
    body={reply.body} resolved={Boolean(reply.resolved_at)||inherited} inheritedResolution={inherited} canEdit={canEdit} canDelete={canDelete} canResolve={canResolve}
    adminEdit={reply.author_id !== me} verse={verse} entry={commentary.id} reply={reply.id} action={action} mentionTargets={parseMentionTargets(reply.mention_targets)??[]} mentionCandidates={mentionCandidates} canReply={threaded&&eligible&&!inherited&&!reply.resolved_at&&access.allows("add_replies")} targetLabel={mentionCandidates.find(x=>x.user_id===reply.author_id)?.label??"Project collaborator"} parentLabel={parentLabel} nested={nested} />;
}

function Footnotes({ notes, anchor }: { notes: Footnote[]; anchor: string }) {
  if (!notes.length) return null;
  return <ol aria-label="Footnotes" className="space-y-1 text-sm text-fg-secondary">{[...notes].sort(ascending).map((note) =>
    <li key={note.sort_order} id={`${anchor}-fn-${note.sort_order}`} className="scroll-mt-24 whitespace-pre-wrap break-words"><span className="rounded bg-surface-elevated px-1 font-mono font-semibold">{`{${note.sort_order}}`}</span> <FootnoteText body={note.body}/></li>
  )}</ol>;
}

type ChapterCoverage = import("@/lib/reader-coverage").ChapterCoverage;

export type ChapterQuery = { created?:string; error?:string; edit?:string; verse?:string; v?:string; intro?:string; commentary?:string; reply?:string; reviewReturn?:string; resume?:string };
type ChapterContent = {
  projectId:number;
  chapter:ReaderChapter;numbering:VerseNumbering;highlight:VerseHighlight|null;selection:ReaderSelection|null;
  panels:Record<string,ReactNode>;coverage:ChapterCoverage;english:Record<string,ReactNode>;verseStart:Record<string,ReactNode>;
  introductionPanel?:IntroductionPanelData;fallbackIntro?:ReactNode;notice:string|null;cookie:string;
};
export async function loadProjectChapterContent(route:CommentaryRoute, query:ChapterQuery={}):Promise<ChapterContent> {
  const { error, edit, verse: requestedVerse, v, intro: introScope } = query;
  const { supabase, user, project, book, chapter, catalog, number, canEdit, access } = await commentaryReaderContext(route);
  const [settings,translationDrafts]=await Promise.all([readProjectTranslationSettings(supabase,project.id),access.allows("edit_translation")?translationDraftAvailable(supabase):false]);
  const [loaded, account, {value: numbering}] = await Promise.all([loadChapter(catalog.osis, number, undefined, settings !== null),loadAccountShell(),readProjectVerseNumbering(supabase,project.id)]);
  if (!loaded) notFound();
  const bundle = settings?.edition === "asv-1901" ? bundledEdition(catalog) : null;
  const displayTitle = readerBookName(account.readerNaming,loaded.slug,loaded.title);
  const alternate = numbering === "english" && resolvesEnglishNumbering(loaded.osis);
  const verseLabel = (verse: number) => projectVerseLabel(numbering, loaded.osis, {chapter: number, verse});
  if (!book || !chapter) {
    const highlight = parseVerseQuery(v);
    const initial = loaded.verses.find(row => row.number === highlight?.start);
    const selection = initial ? { id: initial.osisId, book: loaded.slug, chapter: number, verse: initial.number, title: displayTitle } : null;
    const panels = Object.fromEntries(loaded.verses.map(row => [row.osisId,
      <p key={row.osisId} className="text-sm text-fg-secondary">Commentary and translation editing are not available for this chapter yet.</p>,
    ]));
    return {projectId:project.id,chapter:loaded,numbering,highlight,selection,panels,coverage:{},english:{},verseStart:{},
      introductionPanel:undefined,fallbackIntro:undefined,notice:error??null,cookie:projectResumeCookie(user.id)};

  }
  const namedTranslations=await readNamedProjectTranslations(supabase,project.id,book.work_id);
  const families=namedTranslations.state==="ready"&&namedTranslations.items[0]?.editionId===null?await readProjectTranslationFamilies(supabase,project.id):{state:"off" as const};
  const familyChoices=families.state==="ready"?reuseChoices(families.items,book.work_id):undefined;
  const namedEdition=namedTranslations.state==="ready"&&namedTranslations.items[0]?.consistent?namedTranslations.items[0]:undefined;
  const namedEditingBlocked=families.state==="unavailable"||namedTranslations.state==="unavailable"||(namedTranslations.state==="ready"&&(!namedEdition||!namedTranslations.editable));
  const notesForm = writeCommentary.bind(null, route);
  const studio = mutateStudio.bind(null, route);
  const searchArticles = (access.allows("add_commentary") || access.allows("edit_commentary")) ? findCommentaryArticles.bind(null, route) : undefined;
  const names = parshahNames(catalog.osis,number);
  const [{ data: verseRows }, sections] = await Promise.all([
    supabase.from("verses").select("id,osis_id,number").eq("chapter_id", chapter.id),
    names.length ? supabase.from("sections").select("id,title").eq("work_id", book.work_id).eq("kind", "parashah").in("title", names) : null,
  ]);
  const tabs=introductionTabs(catalog.osis,displayTitle,book.id,chapter.id,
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
  async function loadComments(){
    if(!verseIds.length)return {result:null,threaded:false};
    const fetch=(mentions:boolean,threaded=false)=>supabase.from("commentaries").select(`id,author_id,verse_id,end_verse_id,kind,title,body,body_doc,commentary_footnotes(sort_order,body),project_commentary_discussions(id,author_id,body,created_at,resolved_at${mentions?",mention_targets":""}${threaded?",reply_to_id,thread_root_id":""})`).eq("project_id",project.id).in("verse_id",verseIds).order("sort_order").order("id");
    if(await nestedRepliesAvailable(supabase)){
      const result=await fetch(true,true);
      if(!result.error)return {result,threaded:true};
      if(!["42703","PGRST204"].includes(result.error.code))return {result,threaded:false};
    }
    const result=await fetch(true);
    return {result:result.error&&["42703","PGRST204"].includes(result.error.code)?await fetch(false):result,threaded:false};
  }
  const [commentData,candidates, translations, translationsNotes, portions, profiles, identities, avatars,publicationAvailable,linkShareAvailable,linkShareRows,publicationRows,shareRows,toolsAvailable,bulkMarks] = await Promise.all([
    loadComments(),supabase.rpc("review_mention_candidates",{p_project:project.id}),
    verseIds.length ? supabase.from("project_verse_translations").select("verse_id,body,is_edited,updated_at").eq("project_id", project.id).in("verse_id", verseIds) : null,
    verseIds.length ? supabase.from("project_verse_translation_footnotes").select("verse_id,sort_order,body").eq("project_id", project.id).in("verse_id", verseIds) : null,
    fallback && sectionIds.length ? supabase.from("parashah_introductions").select("section_id,body,body_doc").eq("project_id", project.id).in("section_id", sectionIds) : null,
    supabase.rpc("studio_member_icons", { p_project: project.id }),
    supabase.rpc("studio_member_names",{p_project:project.id}),
    supabase.rpc("studio_member_looks",{p_project:project.id}),
    supabase.rpc("work_publication_available"),supabase.rpc("link_share_available"),supabase.rpc("project_link_shares",{p_project:project.id}),supabase.rpc("project_work_publications",{p_project:project.id}),supabase.rpc("project_published_commentary_links",{p_project:project.id,p_chapter:chapter.id}),
    searchArticles?projectToolsAvailable(supabase,project.id):false,
    verseIds.length?supabase.rpc("project_bulk_translation_verses",{p_project:project.id,p_verses:verseIds}):null,
  ]);
  const {result:comments,threaded}=commentData;
  const bulkOnly=new Set<number>(!bulkMarks?.error&&Array.isArray(bulkMarks?.data)?bulkMarks.data.filter(Number.isSafeInteger):[]);
  const sources=toolsAvailable?projectSources(project.id,route.slug):undefined;
  const branchResolution=threaded&&await replyBranchesAvailable(supabase);

  const managedPublications=decodeManagedWorks(publicationRows.error?null:publicationRows.data);
  const linkShares=decodeManagedLinkShares(linkShareRows.error?null:linkShareRows.data);
  const shareUrls=decodePublishedCommentaryLinks(shareRows.error?null:shareRows.data,canonicalSiteUrl());
  const allEntries=(comments?.data??[]) as unknown as Entry[];
  const availability=access.allows("add_replies")?await projectReplyAvailability(supabase,project.id,allEntries.flatMap(e=>[e.author_id,...(e.project_commentary_discussions??[]).map(r=>r.author_id)])):null;
  const replyAllowed=(id:string|null|undefined)=>!id||availability===null||availability.includes(id);
  const collaborationNames=memberNames(identities.error?null:identities.data),styles=memberAvatars(avatars.error?null:avatars.data);
  const mentionCandidates: MentionTarget[]=enrichMentionCandidates(!candidates.error&&Array.isArray(candidates.data)?candidates.data.flatMap(value=>parseMentionTargets([value])??[]):[],collaborationNames,styles);
  const nameFor=(id:string)=>collaborationNames.get(id)??mentionCandidates.find(x=>x.user_id===id)?.label;
  const loadedError = [projectIntro, bookIntro, chapterIntro, comments, translations, translationsNotes, portions].some((result) => result?.error) || (articles.error && !fallback);
  const avatarIds = new Map<string, string>((profiles.data ?? []).map((profile: { user_id: string; initials: string }) => [profile.user_id, profile.initials]));
  const panels: Record<string, ReactNode> = {};
  const coverage: ChapterCoverage = {};
  const englishNodes: Record<string, ReactNode> = {};
  const verseStart: Record<string, ReactNode> = {};
  const comparisonChoice=!translations?.error&&!!verseRows&&settings&&namedEdition
    ?namedComparisonChoice(project.id,book.work_id,catalog.work,settings.edition,namedEdition):undefined;
  const comparisonCells=comparisonChoice?namedComparisonCells(loaded.osis,number,loaded.verses.map(verse=>{
    const entry=(translations?.data??[]).find(row=>row.verse_id===ids.get(verse.osisId));
    return {osisId:verse.osisId,number:verse.number,translation:settings?.edition==="asv-1901"?bundle?.bodies.get(verse.osisId)??"":verse.translation,hasProjectVerse:ids.has(verse.osisId),edited:entry?.is_edited?entry.body:undefined};
  })):null;
  const comparisonChoices=comparisonChoice?[comparisonChoice,...(loaded.publicTranslationChoices??[])]:loaded.publicTranslationChoices;
  if(comparisonChoice)loaded.publicTranslationChoices=comparisonChoices;
  for (const verse of loaded.verses) {
    const verseId = ids.get(verse.osisId) as number | undefined;
    const notes = (translationsNotes?.data ?? []).filter((note) => note.verse_id === verseId);
    const projectEnglish = (translations?.data ?? []).find((entry) => entry.verse_id === verseId);
    const base = settings?.edition ?? "standard";
    const edited = projectEnglish?.is_edited ? projectEnglish.body : undefined;
    const alternateBase = bundle?.bodies.get(verse.osisId);
    const english = workingTranslation(base, verse.translation, alternateBase, edited);
    const standardFallback = base === "asv-1901" && !alternateBase && edited === undefined;
    const remaining = notes.filter((note) => !english.includes(`{{fn:${note.sort_order}}}`));
    const section = sections?.data?.find((row) => row.title === verse.parashah);
    const portion = portions?.data?.find((row) => row.section_id === section?.id) ?? null;
    const entries = allEntries.filter((entry) => entry.verse_id === verseId);
    if (verseId) coverage[verse.osisId] = { verseId, commentaryCount: entries.length, edited: projectEnglish?.is_edited === true && !bulkOnly.has(verseId) };
    const endChoices = alternate ? loaded.verses.filter(row => row.number >= verse.number).map(row => ({value: row.number, label: verseLabel(row.number)})) : undefined;
    const targetReference = `${displayTitle} ${verseLabel(verse.number)}`;
    const canReorder = canReorderProjectCommentary(access, entries.map(entry => entry.author_id), user.id);
    panels[verse.osisId] = <>
      <h2 className="font-display text-xl font-semibold">{targetReference}</h2>
      {!entries.length && <p className="text-sm text-fg-secondary">No commentary on this verse yet.</p>}
      {verseId && (access.allows("add_commentary") || entries.length > 0) && <CommentaryOrder draftIdentity={access.allows("add_commentary") ? {accountId:user.id,projectId:project.id} : undefined} verse={verseId} targetReference={targetReference} canEdit={canReorder} canAdd={access.allows("add_commentary")} endChoices={endChoices} action={studio} searchArticles={searchArticles} sources={sources} readOrder={readCommentaryOrder.bind(null, route, verseId)} items={entries.map(entry => {
        const endVerse = verseRows?.find(row => row.id === entry.end_verse_id)?.number ?? verse.number;
        const replies = [...(entry.project_commentary_discussions ?? [])].sort((a, b) => a.id - b.id);
        const threadRows=replies.map(row=>({...row,discussionId:entry.id,parentId:row.reply_to_id??null,rootId:row.thread_root_id??null,createdAt:row.created_at,resolvedAt:row.resolved_at}));
        const resolution=threaded?partitionReplyResolution(entry.id,threadRows):null;
        const partition=branchResolution?resolution:null;
        // A resolved reply settles everything under it, and takes no new replies.
        const settledBy=(id:number)=>resolution?.effective.get(id)??null;
        const groups=partition?.unresolved??(threaded?groupReplyThreads(entry.id,threadRows):[]);
        const resolvedBranches=partition?.resolved??[];
        const replyById=new Map(replies.map(row=>[row.id,row]));
        const parentLabel=(parentId:number|null)=>{
          if(parentId===null)return undefined;
          const parent=replyById.get(parentId);
          return parent?(mentionCandidates.find(x=>x.user_id===parent.author_id)?.label??"Project collaborator"):"unavailable reply";
        };
        const renderReply=(row:Reply,nested=false,parentId:number|null=null,inherited=false)=><ReplyCard inherited={inherited} key={row.id} reply={row} commentary={entry} action={studio} verse={verseId!} me={user.id} access={access} initials={avatarIds.get(row.author_id)} name={nameFor(row.author_id)} style={styles.get(row.author_id)} mentionCandidates={mentionCandidates} threaded={threaded} nested={nested} parentLabel={parentLabel(parentId)} eligible={replyAllowed(row.author_id)}/>;

        const canEditNote = canEditVersePost(access, entry.author_id, user.id);
        const canDeleteNote = canDeleteProjectCommentary(access, entry.author_id, user.id, replies.map(reply => reply.author_id));
        const doc = entry.body_doc ?? commentaryDocument(entry.body);
        const anchor = `commentary-${entry.id}`;
        return { id: entry.id, content: <CommentaryCard orderId={entry.id} id={anchor}
          avatar={<Avatar id={entry.author_id} me={user.id} initials={avatarIds.get(entry.author_id)} name={nameFor(entry.author_id)} style={styles.get(entry.author_id)} username={mentionCandidates.find(x=>x.user_id===entry.author_id)?.label} />}
          heading={entry.title?.trim() || entry.end_verse_id != null ? <div>
            {entry.title?.trim() && <h3 className="wrap-anywhere font-semibold">{entry.title.trim()}</h3>}
            {entry.end_verse_id != null && <p className="text-sm text-fg-secondary">Verses {alternate ? verseLabel(verse.number) : verse.number}–{alternate ? verseLabel(endVerse) : endVerse}</p>}
          </div> : null}
          body={<CommentaryBody excerpt={commentaryExcerpt(doc).trim()}>
            <Rich node={doc} anchor={anchor} notes={entry.commentary_footnotes} project={route.slug} />
            <Footnotes notes={entry.commentary_footnotes} anchor={anchor} />
          </CommentaryBody>}
          editor={canEditNote ? {
            action: studio, searchArticles, sources, op: "commentary", verse: verseId, targetReference, entry: entry.id, document: doc,
            draftScope: {accountId:user.id,projectId:project.id,verseId,entryId:entry.id},
            draftBaseline: createHash("sha256").update(JSON.stringify([entry.title,entry.kind,entry.end_verse_id,doc,entry.commentary_footnotes])).digest("hex"),
            title: entry.title ?? undefined, style: entry.kind, end: verseRows?.find(row => row.id === entry.end_verse_id)?.number,
            footnotes: entry.commentary_footnotes, endChoices, label: "Edit commentary", adminEditConfirmed: entry.author_id !== user.id,
          } : undefined}
          publishedShareUrl={shareUrls.get(entry.id)??(linkShares.find(s=>s.kind==="commentary"&&s.sourceId===entry.id&&s.visible)?canonicalSiteUrl()+linkSharePath(linkShares.find(s=>s.kind==="commentary"&&s.sourceId===entry.id&&s.visible)!.id):undefined)}
          linkShareHref={(access.isOwner||entry.author_id===user.id)&&(linkShareAvailable.data===true||linkShares.some(s=>s.kind==="commentary"&&s.sourceId===entry.id))?linkShareReviewPath(route.slug,"commentary",entry.id):undefined}
          publicationHref={(access.isOwner||entry.author_id===user.id)&&(publicationAvailable.data===true||managedPublications.some(work=>work.kind==="commentary"&&work.sourceId===entry.id))?workReviewPath(route.slug,"commentary",entry.id):undefined}
          deleteAction={canDeleteNote ? { action: studio, verse: verseId } : undefined}
          replies={(replies.length > 0 || (access.allows("add_replies")&&replyAllowed(entry.author_id))) && <details data-commentary-thread className="group/thread grid gap-1 border-t border-border-subtle pt-0.5">
            <summary className="flex min-h-11 w-full cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 text-sm text-fg-secondary-elevated hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden" aria-label={`Replies (${replies.length})`} title="Replies">
              <MessageCircle aria-hidden="true" className="size-4" /> <span aria-hidden="true">{replies.length ? `${replies.length} ${replies.length === 1 ? "reply" : "replies"}` : "Reply"}</span>
              <ChevronDown aria-hidden="true" className="ms-auto size-4 group-open/thread:rotate-180" />
            </summary>
            <ReplyThreadProvider enabled={threaded}>
              {replies.length > 0 && <ul aria-label="Replies" className="mb-2 grid gap-1">
                {branchResolution&&groups.length>0&&<li className="px-2 text-xs font-medium text-fg-secondary">Unresolved</li>}
                {threaded?groups.map(group=><li key={group.rootId} data-reply-thread-root={group.rootId}>
                  <ul className="grid gap-1" aria-label="Reply thread">
                    {group.root?renderReply(group.root):<li className="text-xs text-fg-secondary py-2">Original reply unavailable</li>}
                    {group.replies.map(row=>renderReply(row,true,row.parentId,(settledBy(row.id)??row.id)!==row.id))}
                  </ul>
                </li>):replies.map(row=>renderReply(row))}
                {resolvedBranches.length>0&&<li className="grid gap-1 border-t border-border-subtle pt-2">
                  <p className="px-2 text-xs font-medium text-fg-secondary">Resolved</p>
                  <ul aria-label="Resolved reply branches" className="grid gap-1">{resolvedBranches.map(branch=><li key={branch.anchor.id}>
                    <details data-resolved-reply-branch={branch.anchor.id} className="group/resolved min-w-0 rounded-xl bg-md-surface-container">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-sm text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0 flex-1 wrap-anywhere">{nameFor(branch.anchor.author_id)??(branch.anchor.author_id===user.id?"You":"Project collaborator")} · Resolved ({branch.replies.length+1})</span><ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open/resolved:rotate-180"/>
                      </summary>
                      <ul className="grid gap-1 px-1" aria-label="Resolved reply thread">{renderReply(branch.anchor,branch.anchor.parentId!==null,branch.anchor.parentId)}{branch.replies.map(row=>renderReply(row,true,row.parentId,true))}</ul>
                    </details>
                  </li>)}</ul>
                </li>}
              </ul>}
              {access.allows("add_replies")&&<ThreadReplyComposer action={studio} verse={verseId} entry={entry.id} mentionCandidates={mentionCandidates} rootReplyAllowed={replyAllowed(entry.author_id)} hasEligibleNested={threaded&&replies.some(r=>settledBy(r.id)===null&&replyAllowed(r.author_id))}/>}
            </ReplyThreadProvider>
          </details>} /> };
      })} />}
    </>;
    const translation = <PublicVerseTranslation book={loaded.slug} osis={verse.osisId} project={route.slug}
      alternatives={verse.publicTranslationTexts} choices={comparisonChoices} namedCell={comparisonCells?.get(verse.osisId)}
      >
      <p lang="en" className="scripture-en whitespace-pre-wrap wrap-anywhere">
        <Text text={english} anchor={verse.osisId} notes={notes} project={route.slug} />
        {remaining.map(note => <FootnoteMarker key={note.sort_order} number={note.sort_order} anchor={verse.osisId} />)}
      </p>
      {standardFallback && <p className="text-xs text-fg-secondary">Standard base shown. This verse is unavailable in ASV.</p>}
    </PublicVerseTranslation>;
    verseStart[verse.osisId] = <>
      <span id={`verse-number-${verse.number}`} className="block scroll-mt-40" />
      {verseId && <span id={`verse-${verseId}`} className="block scroll-mt-40" />}
      {fallback && section && (portion || canEdit) && <Intro intro={portion} action={notesForm} kind="parashah" label={`${section.title} introduction`} section={section.title} canEdit={canEdit} project={route.slug} />}
    </>;
    const snapshotNotes=notes.map(note=>({sort_order:note.sort_order,body:note.body})).sort(ascending);
    const translationRevision=(translationDrafts||namedEdition)&&settings&&!translations?.error&&!translationsNotes?.error&&verseId&&(!projectEnglish||typeof projectEnglish.updated_at==="string")
      ? {updatedAt:projectEnglish?.updated_at??null,notes:snapshotNotes,baseline:createHash("sha256").update(JSON.stringify([base,projectEnglish?.updated_at??null,english,snapshotNotes])).digest("hex")}
      : undefined;
    englishNodes[verse.osisId] = <div className="grid min-w-0 gap-2">
      {catalog.work !== "quran" && access.allows("edit_translation") && verseId && !namedEditingBlocked && (!namedEdition||translationRevision) ? <StudioEditor key={`${user.id}:${project.id}:${verseId}`} action={studio} op="translation" memoryProject={route.slug} verse={verseId} namedEdition={namedEdition} familyChoices={familyChoices} suggestedTranslationName={namedEdition?project.title+" "+namedEdition.workTitle:undefined} translationDraftScope={translationDrafts&&translationRevision?{accountId:user.id,projectId:project.id,verseId}:undefined} translationRevision={translationRevision}
        value={english} translationBase={settings?.edition} firstEditEdition={settings && !settings.locked ? projectTranslationBaseLabel(settings.edition) : undefined} footnotes={notes} edited={projectEnglish?.is_edited}
        open={edit === String(verseId) || (edit === "first" && loaded.verses[0]?.osisId === verse.osisId)}
        targetReference={targetReference} label={`Edit translation for ${targetReference}`}>
        {translation}
      </StudioEditor> : translation}
      {catalog.work !== "quran" && access.allows("edit_translation")&&(namedEditingBlocked||(namedEdition&&!translationRevision))&&<p className="text-xs text-fg-secondary">{translationEditingBlockedMessage(loaded.translationEditing,access.allows("add_commentary"))}</p>}
      <Footnotes notes={notes} anchor={verse.osisId} />
    </div>;
  }
  const parsed = parseVerseQuery(v);
  const initial = loaded.verses.find(row => parsed ? row.number === parsed.start : String(ids.get(row.osisId)) === (requestedVerse ?? edit));
  const selection = initial ? { id: initial.osisId, book: loaded.slug, chapter: number, verse: initial.number, title: displayTitle } : null;
  const panelTabs=tabs.map(tab=>({...tab,entries:tab.choices.map(choice=>({
    key:choice.key,title:choice.label,add:introHref(route,"new",choice.key),
    articles:(articles.data??[]).filter(item=>fitsScope(item,choice)).map((item,i)=>({
      id:item.id,title:item.title||`Untitled article ${i+1}`,href:introHref(route,item.id),preview:item.body.length>500?item.body.slice(0,500)+"…":item.body,
    })),
  }))}));
  const requested=tabs.some(tab=>tab.kind===introScope || tab.choices.some(choice=>choice.key===introScope))?introScope:undefined;
  const introductionPanel=!articles.error?{tabs:panelTabs,initial:requested,canEdit,move:moveIntro.bind(null,route),remove:deleteIntro.bind(null,route)}:undefined;
  const fallbackIntro=fallback ? <details className="group mb-5">
    <summary className={summary}><FileText aria-hidden="true" className="size-4" /> Articles <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" /></summary>
    <div className="grid gap-2 pt-2">
      <Intro intro={projectIntro?.data??null} action={notesForm} kind="project" label="Project introduction" canEdit={canEdit} project={route.slug} />
      <Intro intro={bookIntro?.data??null} action={notesForm} kind="book" label="Book introduction" canEdit={canEdit && number===1} project={route.slug} />
      <Intro intro={chapterIntro?.data??null} action={notesForm} kind="chapter" label="Chapter introduction" canEdit={canEdit} project={route.slug} />
    </div>
  </details>:undefined;
  return {projectId:project.id,chapter:loaded,numbering,highlight:parsed,selection,panels,coverage,english:englishNodes,verseStart,
    introductionPanel,fallbackIntro,notice:error||(loadedError?"Some project content could not be loaded.":null),cookie:projectResumeCookie(user.id)};
}
