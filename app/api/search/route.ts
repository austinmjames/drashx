import {researchResourceEntities} from "@/lib/research-entity-catalog";
import {resourceSearch,resourceEntityQuery} from "@/lib/resource-search";
import {searchPublicSections} from "@/lib/section-reader";
import { isJsonRequest, readSmallJson, RequestBodyTooLarge } from "@/lib/request-json";
import { createClient, currentUser } from "@/lib/supabase/server";
import { chapterDestination } from "@/lib/reader-navigation";
import { findCatalogBook, publicReferenceVerse, searchPublicVerseText } from "@/lib/scripture";
import {searchPublicVersePageWithIndex} from "@/lib/public-scripture-search-index";
import { typedProjectReference } from "@/lib/project-numbered-reference";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { projectPassageHref } from "@/lib/project-passage";
import { referenceHref } from "@/lib/references";
import { displayedVerseAddresses, projectVerseLabel, type VerseNumbering } from "@/lib/verse-numbering";
import { findParashahMatches, parashahSearchHit } from "@/lib/parashah-search";
import { canSearchScripture, parseScriptureSearchFilter, type ScriptureSearchFilter } from "@/lib/scripture-search";
import { rankSearch, resolveSearchQuery, searchTypes, type SearchHit, type SearchType } from "@/lib/site-search";

const reply = (results: SearchHit[], status = 200) => Response.json({results},{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex","Vary":"Cookie"}});
const slugPattern = /^[a-z0-9-]{1,100}$/;
const handlePattern = /^[a-z][a-z0-9-]{2,29}$/;

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site")==="cross-site" || !isJsonRequest(request)) return reply([],415);
  let q="", project:string|undefined, type:SearchType="all", full:ScriptureSearchFilter|null=null;
  try {
    const body=await readSmallJson(request,1500) as {q?:unknown;type?:unknown;project?:unknown;scripture?:unknown};
    if (typeof body.q!=="string" || body.q.length>120 || !searchTypes.includes(body.type as SearchType)) return reply([],400);
    ({query:q,type}=resolveSearchQuery(body.q,body.type as SearchType));
    if (body.scripture !== undefined) {
      full = parseScriptureSearchFilter(body.scripture);
      if (!full || type !== "verse" || !canSearchScripture(q) || (body.project !== undefined && (typeof body.project !== "string" || !slugPattern.test(body.project)))) return reply([],400);
      const book = full.book ? findCatalogBook(full.book) : null;
      if (full.book && (!book || full.corpus !== "all" && full.corpus !== book.work)) return reply([],400);
    }
    project=type!=="users" && type!=="resource" && typeof body.project==="string" && slugPattern.test(body.project) ? body.project : undefined;
  } catch (error) {return reply([],error instanceof RequestBodyTooLarge ? 413 : 400);}
  if (q.length<2) return reply([]);
  const results: SearchHit[]=[];
  const requestedProject = project;
  const session = project ? await currentUser() : null;
  let numbering: VerseNumbering = "hebrew";
  if (project) {
    const db = session?.supabase;
    const user = session?.user;
    const {data: authorized} = db && user
      ? await db.from("projects").select("id").eq("slug",project).maybeSingle() : {data:null};
    if (!authorized || !db || !user) project = undefined;
    else {
      const {data: member} = await db.from("project_members").select("project_id").eq("project_id",authorized.id).eq("user_id",user.id).maybeSingle();
      if (!member) project = undefined;
      else numbering = (await readProjectVerseNumbering(db,authorized.id)).value;
    }
  }
  if (full) {
    if (requestedProject && !project) return reply([],403);
    const page = searchPublicVersePageWithIndex(q,full);
    return Response.json({...page,results:page.results.map(verse=>{
      const book=findCatalogBook(verse.book);
      return {...verse,kind:"verse",displayReference:book ? projectVerseLabel(numbering,book.osis,{chapter:verse.chapter,verse:verse.verse}) : undefined,href:chapterDestination(project,verse.book,verse.chapter,verse.verse)};
    })},{headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex","Vary":"Cookie"}});
  }
  let reserveResource=false;
  if (type==="all" || type==="verse") {
    const typed=typedProjectReference(q,numbering);
    const portions=typed?.reference.chapter?{primary:[],secondary:[]}:findParashahMatches(q);
    reserveResource=!typed&&!portions.primary.length;
    results.push(...portions.primary.map(row=>parashahSearchHit(row,project,numbering)));
    if (typed && !portions.primary.length) {
      const {reference,targets,explicitHebrew} = typed;
      const book=findCatalogBook(reference.slug);
      if (book) for (const [index,target] of targets.entries()) {
        const chapter = target.chapter ?? 1;
        if (!book.chapters.includes(chapter)) continue;
        const sample = target.verseStart != null ? publicReferenceVerse(book,chapter,target.verseStart) : null;
        if (target.verseStart != null && !sample) continue;
        const suffix = reference.verseStart == null ? "" : `:${reference.verseStart}${reference.verseEnd !== reference.verseStart ? `–${reference.verseEnd}` : ""}`;
        const label = reference.chapter === null ? undefined
          : `${explicitHebrew ? "Hebrew " : ""}${reference.chapter}${suffix}${targets.length > 1 ? ` (part ${index + 1} of ${targets.length})` : ""}`;
        results.push({kind:"verse",title:book.title,
          ...(reference.chapter === null ? {} : {book:book.slug,chapter,displayReference:label}),
          href:project ? projectPassageHref(project,book.slug,chapter,target.verseStart ?? undefined,target.verseEnd ?? undefined)
            : referenceHref(target),
          detail:sample?.translation.slice(0,180)});
      }
    } else if (!portions.primary.length) for (const verse of searchPublicVerseText(q)) {
      const book = findCatalogBook(verse.book);
      const displayReference = book ? projectVerseLabel(numbering,book.osis,{chapter:verse.chapter,verse:verse.verse}) : undefined;
      results.push({...verse,kind:"verse",displayReference,href:chapterDestination(project,verse.book,verse.chapter,verse.verse)});
    }
    results.push(...portions.secondary.map(row=>parashahSearchHit(row,project,numbering)));
    if(!typed&&!portions.primary.length&&results.length<4)results.push(...await searchPublicSections(q,4-results.length));
  }
  if(type==="resource" || type==="all"&&reserveResource){
    let entities:ReturnType<typeof researchResourceEntities>=[];
    try{entities=researchResourceEntities(resourceEntityQuery(q));}catch{/* Static tools remain available if catalog is unavailable. */}
    results.push(...resourceSearch(q,entities,type==="all"));
  }
  const writing = Boolean(project && ["all","article","commentary","tag"].includes(type));
  const people = type==="all" || type==="users";
  if (results.filter(row=>row.kind!=="resource").length<4 && (writing || people)) {
    const access = session ?? {supabase:await createClient(),user:null};
    if (access.supabase) {
      const [texts,profiles] = await Promise.all([
        writing && access.user ? type==="tag" ? access.supabase.rpc("search_project_tags",{p_slug:project,p_query:q}) : access.supabase.rpc("search_project_writing",{p_slug:project,p_query:q,p_type:type}) : null,
        people ? access.supabase.rpc("search_public_profiles",{p_query:q}) : null,
      ]);
      for (const row of texts?.data ?? []) {
        const tag = typeof row.tag==="string" ? {tag:row.tag as string} : {};
        const book = typeof row.book==="string" ? findCatalogBook(row.book) : null;
        if (!project || !book || !book.chapters.includes(row.chapter) || !Number.isSafeInteger(row.entry_id) || row.entry_id<1 || typeof row.label!=="string") continue;
        if (row.kind==="article") results.push({...tag,kind:"article",title:row.label,book:book.slug,chapter:row.chapter,
          displayReference:String(displayedVerseAddresses(numbering,book.osis,{chapter:row.chapter,verse:1})[0]?.chapter ?? row.chapter),
          href:`${chapterDestination(project,book.slug,row.chapter)}/introductions/${row.entry_id}`});
        if (row.kind==="commentary" && Number.isSafeInteger(row.verse)) results.push({...tag,kind:"commentary",title:row.label,book:book.slug,chapter:row.chapter,verse:row.verse,
          displayReference:projectVerseLabel(numbering,book.osis,{chapter:row.chapter,verse:row.verse}),
          href:`${chapterDestination(project,book.slug,row.chapter,row.verse).split("#")[0]}&commentary=${row.entry_id}#commentary-${row.entry_id}`});
      }
      for (const row of profiles?.data ?? []) {
        if (typeof row.handle==="string" && handlePattern.test(row.handle) && typeof row.public_name==="string") {
          results.push({kind:"users",title:row.public_name,detail:"@"+row.handle,href:"/people/"+row.handle});
        }
      }
    }
  }
  return reply(rankSearch(results,type,reserveResource));
}
