import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { nodeDirection } from "@/lib/prose-direction";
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
import { workReviewPath,decodeManagedWorks,commentaryPublicationMenuCandidate } from "@/lib/public-work-publication";
import {IdentityCardTrigger} from "@/app/components/identity-card-provider";
import { enrichMentionCandidates,memberAvatars,memberNames } from "@/lib/collaboration-identity";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import type {Avatar} from "@/lib/avatar";
import { FormSelectMenu } from "@/app/components/select-menu";
import { createHash } from "node:crypto";
import {translationDraftAvailable} from "@/lib/translation-draft-feature";
import { CommentaryReply } from "./commentary-reply";
import { bundledEdition } from "@/lib/bundled-translation-editions";
import {readProjectDxtBaseChapter} from "@/lib/project-dxt-base";
import {stagingDxtFixtureAllowed} from "@/lib/staging-qa-identity.mjs";
import { projectTranslationBaseLabel, readProjectTranslationSettings, workingTranslation } from "@/lib/project-translation-base";
import { loadAccountShell } from "@/lib/account-shell";
import { readerBookName } from "@/lib/reader-names";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { ReplyThreadProvider, ThreadReplyComposer } from "./reply-thread-composer";
import { ReplyContext, ReplySections } from "@/app/components/reply-sections";
import { partitionReplyResolution } from "@/lib/reply-branch-resolution";
import { decodeReaderUnreadRows } from "@/lib/reader-coverage";
import { markVisibleCommentariesRead } from "./reader-receipts";
import { VisibleCommentaryReceipts } from "./reader-receipts-client";
import { projectReplyAvailability } from "@/lib/project-reply-availability";
import { nestedRepliesAvailable } from "@/lib/reply-thread-feature";
import { parseMentionTargets, type MentionTarget } from "@/lib/personal-review";
import { projectVerseLabel, resolvesEnglishNumbering, type VerseNumbering } from "@/lib/verse-numbering";
import Link from "next/link";
import { findCommentaryArticles } from "./article-reference-actions";
import { parseArticleReference, projectArticleReferenceHref } from "@/lib/article-reference";
import { PublicVerseTranslation } from "@/app/components/public-translation-choice";
import type { ReaderChapter, VerseHighlight } from "@/lib/reader-types";
import type { IntroductionPanelData, ReaderSelection } from "./studio-shell";
import { introductionTabs, parshahNames } from "@/lib/introduction-scope";
import { deleteIntro, moveIntro, placeIntro } from "./introductions/actions";
import { introHref, introList, legacyIntroFallback, fitsScope } from "./introductions/data";
import { projectResumeCookie } from "@/lib/project-resume";
import { projectPassageHref } from "@/lib/project-passage";
import { parseVerseQuery } from "@/lib/reader-types";
import { ChevronDown, FileText, Trash2, UserRound } from "lucide-react";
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
import { SuggestionCard } from "./suggestion-card";
import { startSuggestion } from "./suggestion-actions";
import { parseCommentarySuggestions } from "@/lib/commentary-suggestions";
import { readCommentaryPublicationMenu } from "../../../publication/actions";
import { ReferencePreview } from "./reference-preview";
import { writeCommentary } from "./actions";
import { projectSources } from "@/lib/project-sources";
import { projectToolsAvailable } from "@/lib/project-tools-server";
import { StudioEditor } from "./studio-editor";
import { parseTranslationSuggestions, translationChanges } from "@/lib/translation-suggestions";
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
  if (node.type === "paragraph") return <p dir={nodeDirection(node)} className="break-words">{children || <br />}</p>;
  if (node.type === "bulletList") return <ul dir={nodeDirection(node)} className="list-disc space-y-1 ps-5">{children}</ul>;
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
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-elevated"><UserRound className="size-4" aria-hidden="true" /></span>}
    <IdentityCardTrigger username={username} className="min-w-0"><span dir="auto" className="block min-w-0 truncate">{name??(id === me ? "You" : "Project collaborator")}</span></IdentityCardTrigger>
  </div>;
}

type StudioAction = (form: FormData) => Promise<StudioResult>;
function ReplyCard({ action, reply, commentary, verse, me, access, initials, name, style, mentionCandidates, threaded=false, parentLabel, nested=false, eligible=true,inherited=false }:
  { action: StudioAction; reply: Reply; commentary: Entry; verse: number; me: string; access: ReturnType<typeof projectAccessFor>; initials?: string; name?:string; style?:Avatar; mentionCandidates:readonly MentionTarget[]; threaded?:boolean; parentLabel?:string; nested?:boolean; eligible?:boolean;inherited?:boolean }) {

  const resolved = Boolean(reply.resolved_at)||inherited;
  // Read-only until it is marked unresolved; the database refuses the edit too.
  const canEdit = !resolved&&canEditVersePost(access, reply.author_id, me);
  const canDelete = canChangeProjectPost(access, "delete_replies", reply.author_id, me);
  const canResolve = !inherited&&canChangeProjectPost(access, "resolve_replies", commentary.author_id, me);
  const posted = reply.created_at && new Date(reply.created_at);
  return <CommentaryReply avatar={<Avatar id={reply.author_id} me={me} initials={initials} name={name} style={style} username={mentionCandidates.find(x=>x.user_id===reply.author_id)?.label} />}
    time={posted && Number.isFinite(posted.getTime()) ? <time dateTime={reply.created_at} className="text-xs text-fg-secondary">· {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(posted)}</time> : undefined}
    body={reply.body} resolved={resolved} inheritedResolution={inherited} canEdit={canEdit} canDelete={canDelete} canResolve={canResolve}
    adminEdit={reply.author_id !== me} verse={verse} entry={commentary.id} reply={reply.id} action={action} mentionTargets={parseMentionTargets(reply.mention_targets)??[]} mentionCandidates={mentionCandidates} canReply={threaded&&eligible&&!resolved&&access.allows("add_replies")} targetLabel={mentionCandidates.find(x=>x.user_id===reply.author_id)?.label??"Project collaborator"} parentLabel={parentLabel} nested={nested} />;
}

function Footnotes({ notes, anchor }: { notes: Footnote[]; anchor: string }) {
  if (!notes.length) return null;
  return <ol aria-label="Footnotes" className="space-y-1 text-sm text-fg-secondary">{[...notes].sort(ascending).map((note) =>
    <li key={note.sort_order} id={`${anchor}-fn-${note.sort_order}`} className="scroll-mt-24 whitespace-pre-wrap break-words"><span className="rounded bg-surface-elevated px-1 font-mono font-semibold">{`{${note.sort_order}}`}</span> <FootnoteText body={note.body}/></li>
  )}</ol>;
}

type ChapterCoverage = import("@/lib/reader-coverage").ChapterCoverage;

export type ChapterQuery = { created?:string; error?:string; edit?:string; verse?:string; v?:string; intro?:string; commentary?:string; reply?:string; reviewReturn?:string; resume?:string; openCommentary?:string };
type ChapterContent = {
  projectId:number;
  chapter:ReaderChapter;numbering:VerseNumbering;highlight:VerseHighlight|null;selection:ReaderSelection|null;
  panels:Record<string,ReactNode>;panelRevisions:Record<string,string>;coverage:ChapterCoverage;english:Record<string,ReactNode>;verseStart:Record<string,ReactNode>;
  introductionPanel?:IntroductionPanelData;fallbackIntro?:ReactNode;notice:string|null;cookie:string;
};
export async function loadProjectChapterContent(route:CommentaryRoute, query:ChapterQuery={}):Promise<ChapterContent> {
  const { error, edit, verse: requestedVerse, v, intro: introScope } = query;
  const { supabase, user, project, book, chapter, catalog, number, canEdit, access, isOwner } = await commentaryReaderContext(route);
  const names = parshahNames(catalog.osis,number);
  // Reads that do not need each other start together: on a slow connection every wait in a row adds up.
  const settingsRead=readProjectTranslationSettings(supabase,project.id);
  const [settings,loaded,translationDrafts,account,{value: numbering},namedTranslations,verseRead,sections]=await Promise.all([
    settingsRead,settingsRead.then(found=>loadChapter(catalog.osis, number, undefined, found !== null)),
    access.allows("edit_translation")||access.allows("add_replies")?translationDraftAvailable(supabase):false,loadAccountShell(),readProjectVerseNumbering(supabase,project.id),
    book&&chapter?readNamedProjectTranslations(supabase,project.id,book.work_id):{state:"off" as const},
    chapter?supabase.from("verses").select("id,osis_id,number").eq("chapter_id", chapter.id):null,
    book&&chapter&&names.length ? supabase.from("sections").select("id,title").eq("work_id", book.work_id).eq("kind", "parashah").in("title", names) : null,
  ]);
  if (!loaded) notFound();
  // The American Standard Version covers the Bible only; any other collection keeps its own base.
  const asv = settings?.edition === "asv-1901" && (catalog.work === "tanakh" || catalog.work === "nt");
  const bundle = asv ? bundledEdition(catalog) : null;
  const displayTitle = readerBookName(account.readerNaming,loaded.slug,loaded.title);
  const alternate = numbering === "english" && resolvesEnglishNumbering(loaded.osis);
  const verseLabel = (verse: number) => projectVerseLabel(numbering, loaded.osis, {chapter: number, verse});
  if (!book || !chapter) {
    if(settings?.edition==="dxt-2026")throw new Error("The selected DXT base is temporarily unavailable for this chapter. Your project is unchanged.");
    const highlight = parseVerseQuery(v);
    const initial = loaded.verses.find(row => row.number === highlight?.start);
    const selection = initial ? { id: initial.osisId, book: loaded.slug, chapter: number, verse: initial.number, title: displayTitle } : null;
    const panels = Object.fromEntries(loaded.verses.map(row => [row.osisId,
      <p key={row.osisId} className="text-sm text-fg-secondary">Commentary and translation editing are not available for this chapter yet.</p>,
    ]));
    return {projectId:project.id,chapter:loaded,numbering,highlight,selection,panels,panelRevisions:{},coverage:{},english:{},verseStart:{},
      introductionPanel:undefined,fallbackIntro:undefined,notice:error??null,cookie:projectResumeCookie(user.id)};

  }
  const verseRows=verseRead?.data,verseError=verseRead?.error;
  const dxt=settings?.edition==="dxt-2026"&&!verseError&&verseRows?await readProjectDxtBaseChapter(supabase,project.id,chapter.id,verseRows):null;
  if(settings?.edition==="dxt-2026"&&!dxt)throw new Error("The selected DXT base is temporarily unavailable for this chapter. Your project is unchanged.");
  const dxtByOsis=new Map(dxt?.verses.map(row=>[row.osisId,row])??[]);
  // The isolated hosted QA fixture intentionally stores only a few native references.
  // Test only those exact anchors; never truncate or substitute real project text.
  if(dxt&&stagingDxtFixtureAllowed(process.env,route.slug,user.email,isOwner,process.env.NEXT_PUBLIC_DRASHX_QA_BUILD_COMMIT)){
    const fixtureVerses=loaded.verses.filter(verse=>dxtByOsis.has(verse.osisId));
    if(fixtureVerses.length!==dxt.verses.length)throw new Error("The protected DXT fixture has mismatched native references.");
    loaded.verses=fixtureVerses;
  }

  const families=namedTranslations.state==="ready"&&namedTranslations.items[0]?.editionId===null?await readProjectTranslationFamilies(supabase,project.id):{state:"off" as const};
  const familyChoices=families.state==="ready"?reuseChoices(families.items,book.work_id):undefined;
  const namedEdition=namedTranslations.state==="ready"&&namedTranslations.items[0]?.consistent?namedTranslations.items[0]:undefined;
  // The reader badge must describe the working edition, not the native default
  // title returned by the canonical source loader.
  if(namedEdition?.name)loaded.activeTranslation={title:namedEdition.name,abbreviation:namedEdition.abbreviation,editionYear:namedEdition.editionYear,custom:true};
  else if(settings?.edition==="dxt-2026")loaded.activeTranslation={title:"DrashX Translation (DXT 2026)",slug:"dxt-2026"};
  else if(asv)loaded.activeTranslation={title:"American Standard Version (1901)",slug:"asv-1901"};
  const namedEditingBlocked=families.state==="unavailable"||namedTranslations.state==="unavailable"||(namedTranslations.state==="ready"&&(!namedEdition||!namedTranslations.editable));
  const notesForm = writeCommentary.bind(null, route);
  const studio = mutateStudio.bind(null, route);
  const searchArticles = (access.allows("add_commentary") || access.allows("edit_commentary")) ? findCommentaryArticles.bind(null, route) : undefined;
  const tabs=introductionTabs(catalog.osis,displayTitle,book.id,chapter.id,
    [...(sections?.data??[])].sort((a,b)=>names.indexOf(a.title)-names.indexOf(b.title)));
  const ids = new Map((verseRows ?? []).map((row) => [row.osis_id, row.id]));
  const verseIds = [...ids.values()];
  const sectionIds = (sections?.data ?? []).map(({ id }) => id);
  async function loadComments(){
    if(!verseIds.length)return {result:null,threaded:false};
    const fetch=(mentions:boolean,threaded=false)=>supabase.from("commentaries").select(`id,author_id,verse_id,end_verse_id,kind,title,body,body_doc,commentary_footnotes(sort_order,body),project_commentary_discussions(id,author_id,body,created_at,resolved_at${mentions?",mention_targets":""}${threaded?",reply_to_id,thread_root_id":""})`).eq("project_id",project.id).in("verse_id",verseIds).order("sort_order").order("id");
    // Saved threads keep their shape and resolution even while new nested replies are switched off.
    const [threaded,nested]=await Promise.all([nestedRepliesAvailable(supabase),fetch(true,true)]);
    if(!nested.error||!["42703","PGRST204"].includes(nested.error.code))return {result:nested,threaded:threaded&&!nested.error};
    const result=await fetch(true);
    return {result:result.error&&["42703","PGRST204"].includes(result.error.code)?await fetch(false):result,threaded:false};
  }
  const [articles,commentData,candidates, translations, translationsNotes, profiles, identities, avatars,publicationAvailable,linkShareAvailable,linkShareRows,publicationRows,shareRows,toolsAvailable,bulkMarks,unreadRows,suggestionRows,translationSuggestionRows] = await Promise.all([
    introList(supabase,project.id,tabs),loadComments(),supabase.rpc("review_mention_candidates",{p_project:project.id}),
    verseIds.length ? supabase.from("project_verse_translations").select("verse_id,body,is_edited,updated_at").eq("project_id", project.id).in("verse_id", verseIds) : null,
    verseIds.length ? supabase.from("project_verse_translation_footnotes").select("verse_id,sort_order,body").eq("project_id", project.id).in("verse_id", verseIds) : null,
    supabase.rpc("studio_member_icons", { p_project: project.id }),
    supabase.rpc("studio_member_names",{p_project:project.id}),
    supabase.rpc("studio_member_looks",{p_project:project.id}),
    supabase.rpc("work_publication_available"),supabase.rpc("link_share_available"),supabase.rpc("project_link_shares",{p_project:project.id}),supabase.rpc("project_work_publications",{p_project:project.id}),supabase.rpc("project_published_commentary_links",{p_project:project.id,p_chapter:chapter.id}),
    searchArticles||canEdit?projectToolsAvailable(supabase,project.id):false,
    verseIds.length?supabase.rpc("project_bulk_translation_verses",{p_project:project.id,p_verses:verseIds}):null,
    verseIds.length?supabase.rpc("reader_chapter_commentary_unread",{p_project:project.id,p_chapter:chapter.id}):null,
    access.isMember?supabase.rpc("commentary_suggestions",{p_project:project.id,p_chapter:chapter.id}):null,
    access.isMember&&catalog.work!=="quran"?supabase.rpc("translation_suggestions",{p_project:project.id,p_chapter:chapter.id}):null,
  ]);
  const fallback=legacyIntroFallback(articles.error?.code);
  const [projectIntro,bookIntro,chapterIntro,portions]=fallback ? await Promise.all([
    supabase.from("project_introductions").select("body,body_doc").eq("project_id",project.id).maybeSingle(),
    supabase.from("book_introductions").select("title,body,body_doc").eq("project_id",project.id).eq("book_id",book.id).maybeSingle(),
    supabase.from("chapter_introductions").select("body,body_doc").eq("project_id",project.id).eq("chapter_id",chapter.id).maybeSingle(),
    sectionIds.length ? supabase.from("parashah_introductions").select("section_id,body,body_doc").eq("project_id", project.id).in("section_id", sectionIds) : null,
  ]) : [];
  const {result:comments,threaded}=commentData;
  const bulkOnly=new Set<number>(!bulkMarks?.error&&Array.isArray(bulkMarks?.data)?bulkMarks.data.filter(Number.isSafeInteger):[]);
  const sources=searchArticles&&toolsAvailable?projectSources(project.id,route.slug):undefined;

  const managedPublications=decodeManagedWorks(publicationRows.error?null:publicationRows.data);
  const linkShares=decodeManagedLinkShares(linkShareRows.error?null:linkShareRows.data);
  const shareUrls=decodePublishedCommentaryLinks(shareRows.error?null:shareRows.data,canonicalSiteUrl());
  const allEntries=(comments?.data??[]) as unknown as Entry[];
  // Null while suggested edits are switched off.
  const suggestions=suggestionRows&&!suggestionRows.error?parseCommentarySuggestions(suggestionRows.data):null;
  const translationSuggestions=translationSuggestionRows&&!translationSuggestionRows.error?parseTranslationSuggestions(translationSuggestionRows.data):null;
  // Optional until the separately approved receipt migration exists. Fail
  // closed on unavailable/malformed metadata; coverage rails still work.
  const decodedUnread=unreadRows&&!unreadRows.error&&!comments?.error?decodeReaderUnreadRows(unreadRows.data):null;
  const unread=new Set(decodedUnread??[]);
  const availability=access.allows("add_replies")?await projectReplyAvailability(supabase,project.id,allEntries.flatMap(e=>[e.author_id,...(e.project_commentary_discussions??[]).map(r=>r.author_id)])):null;
  const replyAllowed=(id:string|null|undefined)=>!id||availability===null||availability.includes(id);
  const collaborationNames=memberNames(identities.error?null:identities.data),styles=memberAvatars(avatars.error?null:avatars.data);
  const mentionCandidates: MentionTarget[]=enrichMentionCandidates(!candidates.error&&Array.isArray(candidates.data)?candidates.data.flatMap(value=>parseMentionTargets([value])??[]):[],collaborationNames,styles);
  const nameFor=(id:string)=>collaborationNames.get(id)??mentionCandidates.find(x=>x.user_id===id)?.label;
  const loadedError = verseError || [projectIntro, bookIntro, chapterIntro, comments, translations, translationsNotes, portions].some((result) => result?.error) || (articles.error && !fallback);
  const avatarIds = new Map<string, string>((profiles.data ?? []).map((profile: { user_id: string; initials: string }) => [profile.user_id, profile.initials]));
  const panels: Record<string, ReactNode> = {};
  const panelRevisions:Record<string,string>={};
  // A streamed server component can have a fresh React element identity even
  // when its underlying chapter snapshot is unchanged. Version the actual
  // inputs instead. Include authority and visibility in the shared revision so
  // a permission, member, or share change invalidates any earlier panel.
  const unordered=(values:readonly unknown[])=>values.map(value=>JSON.stringify(value)).sort();
  const panelContextRevision=createHash("sha256").update(JSON.stringify([
    project.id,route.slug,user.id,chapter.id,number,displayTitle,numbering,
    access.level,access.permissions,access.isMember,threaded,Boolean(searchArticles),toolsAvailable,
    unordered(mentionCandidates),unordered([...collaborationNames]),unordered([...styles]),unordered([...avatarIds]),
    availability===null?null:[...availability].sort(),publicationAvailable.data===true,linkShareAvailable.data===true,
    unordered(managedPublications),unordered(linkShares),unordered([...shareUrls]),
    unordered(verseRows?.map(row=>[row.id,row.osis_id,row.number])??[]),Boolean(loadedError),
  ])).digest("hex");
  const coverage: ChapterCoverage = {};
  const englishNodes: Record<string, ReactNode> = {};
  const verseStart: Record<string, ReactNode> = {};
  const comparisonChoice=!translations?.error&&!!verseRows&&settings&&namedEdition
    ?namedComparisonChoice(project.id,book.work_id,catalog.work,settings.edition,namedEdition):undefined;
  const comparisonCells=comparisonChoice?namedComparisonCells(loaded.osis,number,loaded.verses.map(verse=>{
    const entry=(translations?.data??[]).find(row=>row.verse_id===ids.get(verse.osisId));
    return {osisId:verse.osisId,number:verse.number,translation:dxt?dxtByOsis.get(verse.osisId)?.body??"":asv?bundle?.bodies.get(verse.osisId)??"":verse.translation,hasProjectVerse:ids.has(verse.osisId),edited:entry?.is_edited?entry.body:undefined};
  })):null;
  const comparisonChoices=comparisonChoice?[comparisonChoice,...(loaded.publicTranslationChoices??[])]:loaded.publicTranslationChoices;
  if(comparisonChoice)loaded.publicTranslationChoices=comparisonChoices;
  for (const verse of loaded.verses) {
    const verseId = ids.get(verse.osisId) as number | undefined;
    const notes = (translationsNotes?.data ?? []).filter((note) => note.verse_id === verseId);
    const projectEnglish = (translations?.data ?? []).find((entry) => entry.verse_id === verseId);
    const base = settings?.edition ?? "standard";
    const edited = projectEnglish?.is_edited ? projectEnglish.body : undefined;
    const sourceDxt = dxtByOsis.get(verse.osisId);
    const alternateBase = settings?.edition==="dxt-2026"?sourceDxt?.body:bundle?.bodies.get(verse.osisId);
    const english = workingTranslation(base, verse.translation, alternateBase, edited);
    const standardFallback = asv && !alternateBase && edited === undefined;
    const remaining = notes.filter((note) => !english.includes(`{{fn:${note.sort_order}}}`));
    const section = sections?.data?.find((row) => row.title === verse.parashah);
    const portion = portions?.data?.find((row) => row.section_id === section?.id) ?? null;
    const entries = allEntries.filter((entry) => entry.verse_id === verseId);
    const resolution=new Map(entries.map(entry=>{
      const rows=(entry.project_commentary_discussions??[]).map(row=>({...row,discussionId:entry.id,parentId:row.reply_to_id??null,rootId:row.thread_root_id??null,createdAt:row.created_at,resolvedAt:row.resolved_at}));
      return [entry.id,partitionReplyResolution(entry.id,rows)] as const;
    }));
    const attention=decodedUnread!==null?{
      unreadIds:entries.filter(entry=>entry.author_id!==user.id&&unread.has(entry.id)).map(entry=>entry.id),
      unresolved:entries.some(entry=>Boolean(resolution.get(entry.id)?.unresolved.length)),
    }:undefined;
    if (verseId) coverage[verse.osisId] = { verseId, commentaryCount: entries.length, edited: projectEnglish?.is_edited === true && !bulkOnly.has(verseId),attention };
    panelRevisions[verse.osisId]=createHash("sha256").update(JSON.stringify([
      panelContextRevision,verse.osisId,verseId,
      // Commentary entry order is meaningful; nested rows are normalized to
      // the same deterministic order used by the panel.
      entries.map(entry=>({...entry,commentary_footnotes:[...entry.commentary_footnotes].sort(ascending),
        project_commentary_discussions:[...(entry.project_commentary_discussions??[])].sort((a,b)=>a.id-b.id)})),
      attention,entries.map(entry=>suggestions?.filter(row=>row.entry===entry.id)??null),
    ])).digest("hex");
    const endChoices = alternate ? loaded.verses.filter(row => row.number >= verse.number).map(row => ({value: row.number, label: verseLabel(row.number)})) : undefined;
    const targetReference = `${displayTitle} ${verseLabel(verse.number)}`;
    const canReorder = canReorderProjectCommentary(access, entries.map(entry => entry.author_id), user.id);
    const canAdd = Boolean(verseId) && access.allows("add_commentary");
    const empty = !entries.length && <p className="text-sm text-fg-secondary">No commentary on this verse yet.</p>;
    panels[verse.osisId] = <>
      {verseId&&attention&&attention.unreadIds.length>0?<VisibleCommentaryReceipts ids={attention.unreadIds} mark={markVisibleCommentariesRead.bind(null,route,verseId)}/>:null}
      {!canAdd && <><h2 className="font-display text-xl font-semibold">{targetReference}</h2>{empty}</>}
      {verseId && (canAdd || entries.length > 0) && <CommentaryOrder empty={empty} draftIdentity={access.allows("add_commentary") ? {accountId:user.id,projectId:project.id} : undefined} verse={verseId} targetReference={targetReference} canEdit={canReorder} canAdd={canAdd} endChoices={endChoices} action={studio} searchArticles={searchArticles} sources={sources} readOrder={readCommentaryOrder.bind(null, route, verseId)} items={entries.map(entry => {
        const endVerse = verseRows?.find(row => row.id === entry.end_verse_id)?.number ?? verse.number;
        const replies = [...(entry.project_commentary_discussions ?? [])].sort((a, b) => a.id - b.id);
        // A resolved reply settles everything under it: both the panel and
        // chapter marker use the same effective resolution.
        const {unresolved:groups,resolved:resolvedBranches}=resolution.get(entry.id)!;
        const openCount=replies.length-resolvedBranches.reduce((total,branch)=>total+1+branch.replies.length,0);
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
        const canSuggest=suggestions!==null&&!canEditNote&&access.allows("add_replies")&&replyAllowed(entry.author_id);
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
          publication={commentaryPublicationMenuCandidate(entry.author_id===user.id,access.isOwner,publicationAvailable.data===true,managedPublications.find(work=>work.kind==="commentary"&&work.sourceId===entry.id)?.state)?{href:workReviewPath(route.slug,"commentary",entry.id),load:readCommentaryPublicationMenu.bind(null,route.slug,entry.id)}:undefined}
          suggest={canSuggest ? {
            action: studio, op: "commentary", verse: verseId, targetReference, entry: entry.id, endChoices, footnotes: [], label: "Suggest an edit",
            load: startSuggestion.bind(null, route, verseId, entry.id),
          } : undefined}
          suggestions={suggestions?.some(row=>row.entry===entry.id) ? suggestions.filter(row=>row.entry===entry.id).map(row=><SuggestionCard key={row.reply} suggestion={row} verse={verseId} action={studio} mine={row.author===user.id}
            from={row.author===user.id?"You":nameFor(row.author)??"Project collaborator"} waitingFor={nameFor(entry.author_id)??"the author"}/>) : undefined}
          deleteAction={canDeleteNote ? { action: studio, verse: verseId } : undefined}
          replies={(replies.length > 0 || (access.allows("add_replies")&&replyAllowed(entry.author_id))) && <div data-commentary-thread className="border-t border-border-subtle pt-0.5"><ReplyThreadProvider enabled={threaded}>
            <ReplySections collapsible count={openCount} resolvedCount={replies.length-openCount} emptyLabel={access.allows("add_replies")?"Reply":undefined}
              open={<>
                {groups.length > 0 && <ul aria-label="Replies" className="mb-2 grid gap-1">{groups.map(group=><li key={group.rootId} data-reply-thread-root={group.rootId}>
                  <ul className="grid gap-1" aria-label="Reply thread">
                    {group.root?renderReply(group.root):<li className="text-xs text-fg-secondary py-2">Original reply unavailable</li>}
                    {group.replies.map(row=>renderReply(row,true,row.parentId))}
                  </ul>
                </li>)}</ul>}
                {access.allows("add_replies")&&<ThreadReplyComposer action={studio} verse={verseId} entry={entry.id} mentionCandidates={mentionCandidates} rootReplyAllowed={replyAllowed(entry.author_id)} hasEligibleNested={threaded&&groups.some(g=>[g.root,...g.replies].some(r=>r&&replyAllowed(r.author_id)))}/>}
              </>}
              resolved={<ul aria-label="Resolved replies" className="grid gap-1">{resolvedBranches.map(branch=><li key={branch.anchor.id} data-resolved-reply-branch={branch.anchor.id}>
                <ReplyContext body={replyById.get(branch.anchor.parentId??-1)?.body}/>
                <ul className="grid gap-1" aria-label="Resolved reply thread">{renderReply(branch.anchor,false,branch.anchor.parentId)}{branch.replies.map(row=>renderReply(row,true,row.parentId,true))}</ul>
              </li>)}</ul>} />
          </ReplyThreadProvider></div>} /> };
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
    const wording={edition:base,body:edited??null,notes:snapshotNotes};
    const canSuggestTranslation=translationSuggestions!==null&&verseId&&!access.allows("edit_translation")&&access.allows("add_replies")&&settings&&!translations?.error&&!translationsNotes?.error;
    englishNodes[verse.osisId] = <div className="grid min-w-0 gap-2">
      {catalog.work !== "quran" && access.allows("edit_translation") && verseId && !namedEditingBlocked && (!namedEdition||translationRevision) ? <StudioEditor key={`${user.id}:${project.id}:${verseId}`} action={studio} op="translation" memoryProject={route.slug} verse={verseId} namedEdition={namedEdition} familyChoices={familyChoices} suggestedTranslationName={namedEdition?project.title+" "+namedEdition.workTitle:undefined} translationDraftScope={translationDrafts&&translationRevision?{accountId:user.id,projectId:project.id,verseId}:undefined} translationRevision={translationRevision}
        value={english} translationBase={settings?.edition} firstEditEdition={settings && !settings.locked ? projectTranslationBaseLabel(settings.edition) : undefined} footnotes={notes} edited={projectEnglish?.is_edited}
        open={edit === String(verseId) || (edit === "first" && loaded.verses[0]?.osisId === verse.osisId)}
        targetReference={targetReference} label={`Edit translation for ${targetReference}`}>
        {translation}
      </StudioEditor> : canSuggestTranslation ? <StudioEditor key={`${user.id}:${project.id}:${verseId}:suggest`} action={studio} op="translation" verse={verseId} suggestion={{seen:JSON.stringify(wording)}}
        translationDraftScope={translationDrafts&&translationRevision?{accountId:user.id,projectId:project.id,verseId}:undefined} translationRevision={translationRevision}
        value={english} footnotes={notes} targetReference={targetReference} label={`Suggest an edit to the translation for ${targetReference}`}>
        {translation}
      </StudioEditor> : translation}
      {catalog.work !== "quran" && access.allows("edit_translation")&&(namedEditingBlocked||(namedEdition&&!translationRevision))&&<p className="text-xs text-fg-secondary">{translationEditingBlockedMessage(loaded.translationEditing,access.allows("add_commentary"))}</p>}
      <Footnotes notes={notes} anchor={verse.osisId} />
      {verseId&&translationSuggestions?.filter(row=>row.verse===verseId).map(row=><SuggestionCard key={row.id} kind="translation" verse={verseId} action={studio} reason={row.reason} mine={row.author===user.id}
        suggestion={{...translationChanges(row,wording,english),reply:row.id,entry:row.id,formatting:false,canDecide:access.allows("edit_translation"),seen:""}}
        blocked={settings&&!settings.locked||namedEdition?.editionId===null?"Edit a verse first. That sets up this project’s translation, and then you can accept suggestions.":undefined}
        from={row.author===user.id?"You":nameFor(row.author)??"Project collaborator"} waitingFor="someone who can edit the translation"/>)}
      {sourceDxt&&sourceDxt.notes.length>0&&<details className="min-w-0 text-sm text-fg-secondary">
        <DisclosureSummary>DXT 2026 source notes ({sourceDxt.notes.length})</DisclosureSummary>
        <ol className="grid min-w-0 gap-3 ps-4">{sourceDxt.notes.map(note=><li key={note.id} className="grid min-w-0 gap-1">
          {(note.title||note.label)&&<p className="font-medium wrap-anywhere">{note.title??note.label}</p>}
          {note.anchor&&<p className="text-xs wrap-anywhere">Source edition anchor: {note.anchor}</p>}
          <p className="whitespace-pre-wrap wrap-anywhere"><FootnoteText body={note.body}/></p>
          {note.sources.length>0&&<p className="text-xs wrap-anywhere">Sources: {note.sources.join("; ")}</p>}
        </li>)}</ol>
      </details>}
    </div>;
  }
  const parsed = parseVerseQuery(v);
  const initial = loaded.verses.find(row => parsed ? row.number === parsed.start : String(ids.get(row.osisId)) === (requestedVerse ?? edit));
  const selection = initial ? { id: initial.osisId, book: loaded.slug, chapter: number, verse: initial.number, title: displayTitle } : null;
  const panelTabs=tabs.map(tab=>({...tab,entries:tab.choices.map(choice=>({
    key:choice.key,title:choice.label,add:introHref(route,"new",choice.key),
    articles:(articles.data??[]).filter(item=>fitsScope(item,choice)).sort((a,b)=>Number(!!a.at_end)-Number(!!b.at_end)).map((item,i)=>({
      id:item.id,title:item.title||`Untitled article ${i+1}`,href:introHref(route,item.id),preview:item.body.length>500?item.body.slice(0,500)+"…":item.body,
      atEnd:item.at_end===undefined?undefined:!!item.at_end,
    })),
  }))}));
  const requested=tabs.some(tab=>tab.kind===introScope || tab.choices.some(choice=>choice.key===introScope))?introScope:undefined;
  const introductionPanel=!articles.error?{history:canEdit&&toolsAvailable?`/projects/${encodeURIComponent(route.slug)}/tools/history?book=${loaded.slug}&chapter=${number}`:undefined,tabs:panelTabs,initial:requested,canEdit,move:moveIntro.bind(null,route),place:placeIntro.bind(null,route),remove:deleteIntro.bind(null,route)}:undefined;
  const fallbackIntro=fallback ? <details className="group mb-5">
    <summary className={summary}><FileText aria-hidden="true" className="size-4" /> Articles <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" /></summary>
    <div className="grid gap-2 pt-2">
      <Intro intro={projectIntro?.data??null} action={notesForm} kind="project" label="Project introduction" canEdit={canEdit} project={route.slug} />
      <Intro intro={bookIntro?.data??null} action={notesForm} kind="book" label="Book introduction" canEdit={canEdit && number===1} project={route.slug} />
      <Intro intro={chapterIntro?.data??null} action={notesForm} kind="chapter" label="Chapter introduction" canEdit={canEdit} project={route.slug} />
    </div>
  </details>:undefined;
  return {projectId:project.id,chapter:loaded,numbering,highlight:parsed,selection,panels,panelRevisions,coverage,english:englishNodes,verseStart,
    introductionPanel,fallbackIntro,notice:error||(loadedError?"Some project content could not be loaded.":null),cookie:projectResumeCookie(user.id)};
}
