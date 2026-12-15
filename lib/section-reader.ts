import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";

export const SECTION_INDEX = "/read/sections";
const PAGE_SIZE = 40;
const slugToken = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type SectionWork = { id: number; slug: string; title: string; language_code: string; license: string; attribution: string };
export type ReaderSection = { id: number; slug: string; title: string; kind: string };
export type SectionText = { language_code: string; direction: "rtl" | "ltr"; body: string };
type SectionStep = ReaderSection & { depth: number };

function isSectionStep(value: unknown): value is SectionStep {
  if (!value || typeof value !== "object") return false;
  const step = value as Record<string,unknown>;
  return typeof step.id === "number" && typeof step.depth === "number" &&
    typeof step.slug === "string" && typeof step.title === "string" && typeof step.kind === "string";
}

function publicClient() {
  const {url, key, configured} = supabaseEnv();
  return configured ? createClient(url, key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {fetch: (input, init) => fetch(input, {...init, cache:"no-store"})},
  }) : null;
}

export function sectionReaderHref(work?: string, segments: string[] = [], page = 1): string {
  const path = work ? `/${[work,...segments].map(encodeURIComponent).join("/")}` : "";
  return `${SECTION_INDEX}${path}${page > 1 ? `?page=${page}` : ""}`;
}

export function parseSectionPage(input: string | string[] | undefined): number | null {
  if (input === undefined) return 1;
  if (typeof input !== "string" || !/^[1-9]\d{0,5}$/.test(input)) return null;
  return Number(input);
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
  return {kind:"ok", works:data ?? []} as const;
}

export async function readSection(workSlug: string, segments: string[], page: number) {
  if (![workSlug,...segments].every(token => slugToken.test(token))) return {kind:"missing"} as const;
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
  const trail = path.data.sort((a,b) => a.depth-b.depth);
  if (trail.length !== segments.length || trail.some((step,i) => step.depth !== i + 1 || step.slug !== segments[i])) return {kind:"missing"} as const;
  const node = trail.at(-1);
  const skip = (page - 1) * PAGE_SIZE;
  let childQuery = client.from("sections").select("id,slug,title,kind").eq("work_id",work.id);
  childQuery = node ? childQuery.eq("parent_id",node.id) : childQuery.is("parent_id",null);
  const [children,texts] = await Promise.all([
    childQuery.order("sort_order").order("id").range(skip,skip+PAGE_SIZE).overrideTypes<ReaderSection[],{merge:false}>(),
    node ? client.from("section_texts").select("language_code,direction,body").eq("section_id",node.id)
      .order("language_code").overrideTypes<SectionText[],{merge:false}>() : Promise.resolve({data:[] as SectionText[],error:null}),
  ]);
  if (children.error || texts.error) return {kind:"unavailable"} as const;
  const items = children.data ?? [];
  if (!items.length && (page > 1 || !node)) return {kind:"missing"} as const;
  const languages = (texts.data ?? []).sort((a,b) => Number(b.language_code === work.language_code) - Number(a.language_code === work.language_code));
  return {
    kind:"ok",work,trail,node,children:items.slice(0,PAGE_SIZE),texts:languages,
    hasNext: items.length > PAGE_SIZE,
  } as const;
}
