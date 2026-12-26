import { createClient } from "@supabase/supabase-js";
import { languageAvailability,passageLanguageAvailability,type LanguageAvailability } from "@/lib/language-availability";
import { supabaseEnv } from "@/lib/supabase/env";

export const SECTION_INDEX = "/read/sections";
const PAGE_SIZE = 40;
const slugToken = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type SectionWork = { id: number; slug: string; title: string; language_code: string; license: string; attribution: string };
export type ReaderSection = { id: number; slug: string; title: string; kind: string };
export type SectionText = { language_code: string; direction: "rtl" | "ltr"; body: string };
export type SectionStep = ReaderSection & { depth: number };

function isSectionStep(value: unknown): value is SectionStep {
  if (!value || typeof value !== "object") return false;
  const step = value as Record<string,unknown>;
  return typeof step.id === "number" && Number.isSafeInteger(step.id) && step.id>0 &&
    typeof step.depth === "number" && Number.isSafeInteger(step.depth) && step.depth>0 &&
    typeof step.slug === "string" && slugToken.test(step.slug) && typeof step.title === "string" && Boolean(step.title.trim()) &&
    typeof step.kind === "string" && Boolean(step.kind.trim());
}

/** Canonical breadcrumb paths must match every segment and depth, without
 * revisiting a node. Repeated slugs at distinct levels are valid. Sorting
 * the result does not mutate the database response. No fixed depth cap. */
export function validateSectionTrail(raw:unknown,segments:readonly string[]):SectionStep[]|null{
  if(!Array.isArray(raw)||!raw.every(isSectionStep)||raw.length!==segments.length)return null;
  const trail=[...raw].sort((a,b)=>a.depth-b.depth);
  const seen=new Set<number>();
  for(const [index,step] of trail.entries()){
    if(step.depth!==index+1||step.slug!==segments[index]||seen.has(step.id))return null;
    seen.add(step.id);
  }
  return trail;
}

function publicClient() {
  const {url, key, configured} = supabaseEnv();
  return configured ? createClient(url, key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {fetch: (input, init) => fetch(input, {...init, cache:"no-store"})},
  }) : null;
}

export function sectionReaderHref(work?: string, segments: readonly string[] = [], page = 1): string {
  const path = work ? `/${[work,...segments].map(encodeURIComponent).join("/")}` : "";
  return `${SECTION_INDEX}${path}${page > 1 ? `?page=${page}` : ""}`;
}

export function parseSectionPage(input: string | string[] | undefined): number | null {
  if (input === undefined) return 1;
  if (typeof input !== "string" || !/^[1-9]\d{0,5}$/.test(input)) return null;
  return Number(input);
}

async function availabilityForWorks(client:NonNullable<ReturnType<typeof publicClient>>,works:readonly {id:number;language_code:string}[]){
 const map=new Map<number,LanguageAvailability>();
 for(let offset=0;offset<works.length;offset+=100){
  const chunk=works.slice(offset,offset+100);
  const {data,error}=await client.rpc("section_work_language_availability",{p_work_ids:chunk.map(work=>work.id)});
  if(error||!Array.isArray(data))continue;
  for(const row of data){const work=chunk.find(item=>item.id===row.work_id);
   if(!work||!Array.isArray(row.languages))continue;
   const availability=languageAvailability(work.language_code,row.languages,Number(row.readable_units),Number(row.english_units));if(availability)map.set(work.id,availability);
  }
 }
 return map;
}

/** Browse by religion only when the exact separately imported section work
 * exists with a root. No speculative catalog entry or licensed text download. */
export async function listSectionTraditionWorks(){
 const client=publicClient();if(!client)return [];
 const {data,error}=await client.from("works").select("slug,title,sections!inner(id)").in("slug",["quran","book-of-mormon-1920"]).is("sections.parent_id",null).limit(1,{referencedTable:"sections"});
 if(error||!Array.isArray(data))return [];
 return data.filter(w=>["quran","book-of-mormon-1920"].includes(w.slug)&&typeof w.title==="string"&&w.title.trim()&&Array.isArray(w.sections)&&w.sections.length>0).map(w=>({slug:w.slug,title:w.title}));
}

export async function listSectionWorks() {
  const client = publicClient();
  if (!client) return {kind:"unconfigured"} as const;
  const {data,error} = await client.from("works").select("id,slug,title,language_code,sections!inner(id)")
    .is("sections.parent_id",null)
    .limit(1,{referencedTable:"sections"})
    .order("sort_order")
    .order("id");
  if (error) return {kind:"unavailable"} as const;
  const works=(data??[]).filter(work=>work.slug!=="quran");
  const availability=await availabilityForWorks(client,works);
  return {kind:"ok", works:works.map(work=>({...work,availability:availability.get(work.id)??null}))} as const;
}

export async function readSectionMetadata(workSlug:string,segments:string[]){
  if(![workSlug,...segments].every(token=>token.length<=120&&slugToken.test(token))||segments.length>40)return null;
  const client=publicClient();if(!client)return null;
  const {data:work,error}=await client.from("works").select("id,slug,title").eq("slug",workSlug).maybeSingle();
  if(error||!work||work.slug!==workSlug||typeof work.title!=="string"||!work.title.trim())return null;
  const path=segments.length?await client.rpc("read_section_path",{p_work_id:work.id,p_slugs:segments}):{data:[],error:null};
  if(path.error)return null;
  const trail=validateSectionTrail(path.data,segments);if(!trail)return null;
  if(!segments.length){
    const root=await client.from("sections").select("id").eq("work_id",work.id).is("parent_id",null).limit(1);
    if(root.error||!root.data?.length)return null;
  }
  return {workTitle:work.title,title:trail.at(-1)?.title??work.title,path:sectionReaderHref(workSlug,segments)};
}

export async function readSection(workSlug: string, segments: string[], page: number) {
  if (!Number.isSafeInteger(page)||page<1||page>999999||![workSlug,...segments].every(token => slugToken.test(token))) return {kind:"missing"} as const;
  const client = publicClient();
  if (!client) return {kind:"unconfigured"} as const;
  const {data:work,error:workError} = await client.from("works").select("id,slug,title,language_code,license,attribution")
    .eq("slug",workSlug).maybeSingle<SectionWork>();
  if (workError) return {kind:"unavailable"} as const;
  if (!work) return {kind:"missing"} as const;

  const path = segments.length ?
    await client.rpc("read_section_path",{p_work_id:work.id,p_slugs:segments}) :
    {data:[] as SectionStep[],error:null};
  if (path.error || !Array.isArray(path.data) || !path.data.every(isSectionStep)) return {kind:"unavailable"} as const;
  const trail=validateSectionTrail(path.data,segments);
  if (!trail) return {kind:"missing"} as const;
  const node = trail.at(-1);
  const skip = (page - 1) * PAGE_SIZE;
  let childQuery = client.from("sections").select("id,slug,title,kind").eq("work_id",work.id);
  childQuery = node ? childQuery.eq("parent_id",node.id) : childQuery.is("parent_id",null);
  const [children,texts,rootAvailability] = await Promise.all([
    childQuery.order("sort_order").order("id").range(skip,skip+PAGE_SIZE).overrideTypes<ReaderSection[],{merge:false}>(),
    node ? client.from("section_texts").select("language_code,direction,body").eq("section_id",node.id)
      .order("language_code").overrideTypes<SectionText[],{merge:false}>() : Promise.resolve({data:[] as SectionText[],error:null}),
    node?Promise.resolve(null):availabilityForWorks(client,[work]),
  ]);
  if (children.error || texts.error) return {kind:"unavailable"} as const;
  const items = children.data ?? [];
  if (!items.length && (page > 1 || !node)) return {kind:"missing"} as const;
  // The Quran is a separate read-only outline. Fetch the current surah page
  // of ayahs in one bounded query, retaining each original verse identity.
  let childTexts:Record<number,SectionText[]>|null=null;
  if(workSlug==="quran"&&node?.kind==="surah"&&items.length){
    const current=items.slice(0,PAGE_SIZE),ids=current.map(item=>item.id);
    const batch=await client.from("section_texts").select("section_id,language_code,direction,body").in("section_id",ids).order("language_code");
    if(batch.error||!Array.isArray(batch.data))return {kind:"unavailable"} as const;
    childTexts={};
    for(const row of batch.data){
      if(!ids.includes(row.section_id)||!["ar","en"].includes(row.language_code)||row.direction!==(row.language_code==="ar"?"rtl":"ltr")||typeof row.body!=="string"||!row.body.trim()||childTexts[row.section_id]?.some(t=>t.language_code===row.language_code))return {kind:"unavailable"} as const;
      (childTexts[row.section_id]??=[]).push({language_code:row.language_code,direction:row.direction,body:row.body});
    }
    if(ids.some(id=>!childTexts?.[id]?.some(t=>t.language_code==="ar")))return {kind:"unavailable"} as const;
  }
  const languages = (texts.data ?? []).sort((a,b) => Number(b.language_code === work.language_code) - Number(a.language_code === work.language_code));
  // A text-bearing passage has exact local coverage; avoid scanning the whole
  // work on every leaf. Aggregate only on work roots and structural outlines.
  const availability=rootAvailability??(languages.some(text=>text.body.trim())?null:await availabilityForWorks(client,[work]));
  return {
    kind:"ok",work,trail,node,children:items.slice(0,PAGE_SIZE),texts:languages,childTexts,
    workAvailability:availability?.get(work.id)??null,passageAvailability:passageLanguageAvailability(work.language_code,languages),
    hasNext: items.length > PAGE_SIZE,
  } as const;
}

/** Public original/translated section matches only, using the actual ancestor
 * path from the reader catalog. Older schemas keep canonical search intact. */
export async function searchPublicSections(query:string,limit=4){
 const client=publicClient();if(!client||query.trim().length<2||query.length>120||!Number.isSafeInteger(limit)||limit<1||limit>4)return [];
 const {data,error}=await client.rpc("search_catalog_sections",{p_query:query,p_limit:limit});
 if(error||!Array.isArray(data))return [];
 return data.flatMap(row=>typeof row.work_slug==="string"&&slugToken.test(row.work_slug)&&typeof row.work_title==="string"&&typeof row.title==="string"&&typeof row.detail==="string"&&Array.isArray(row.segments)&&row.segments.length>0&&row.segments.every((part:unknown)=>typeof part==="string"&&slugToken.test(part))
  ? [{kind:"verse" as const,title:`Section · ${row.work_title} · ${row.title}`,href:sectionReaderHref(row.work_slug,row.segments),detail:row.detail}]:[]);
}

export async function sectionTranslationAvailable(sectionId:number){
 const client=publicClient();if(!client||!Number.isSafeInteger(sectionId)||sectionId<1)return false;
 const {data,error}=await client.rpc("section_translation_capability",{p_section:sectionId});
 return !error&&data===true;
}
