import { SaveSelect } from "@/app/components/save-select";
import {readProjectTranslationFamilies} from "@/lib/project-translation-families-server";
import {TranslationFamilySettings} from "./translation-family-settings";
import {readNamedProjectTranslations} from "@/lib/named-project-translations-server";
import {normalizeNamedTranslation,positiveNamedId,parseNamedTranslationMetadata,type NamedTranslationMetadata,type NamedProjectTranslation,type NamedTranslationState} from "@/lib/named-project-translations";
import {NamedTranslationMetadataDetails} from "./named-translation-metadata-details";
import {NamedTranslationName,type NameSaveResult} from "./named-translation-names";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { StatusNotice } from "@/app/components/status-notice";
import { PROJECT_TRANSLATION_BASES, DXT_PROJECT_TRANSLATION_BASE, projectDxtBaseAvailable, parseProjectTranslationBase, projectTranslationBaseLabel, type ProjectTranslationSettings } from "@/lib/project-translation-base";
import { currentUser } from "@/lib/supabase/server";

async function chooseTranslation(slug: string, form: FormData) {
  "use server";
  const href = `/projects/${encodeURIComponent(slug)}`;
  const choice = parseProjectTranslationBase(form.get("edition"));
  if (!choice) redirect(href + "?tab=settings&translation=error#project-translation");
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=" + encodeURIComponent(href));
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) redirect("/projects");
  const { data, error } = await supabase.rpc("choose_project_translation", { p_project: project.id, p_edition: choice });
  revalidatePath(href);
  redirect(href + `?tab=settings&translation=${error ? "error" : data ? "saved" : "locked"}#project-translation`);
}

async function saveTranslationName(slug:string,expected:NamedProjectTranslation,raw:string):Promise<NameSaveResult>{
  "use server";
  const name=normalizeNamedTranslation(raw),work=positiveNamedId(expected?.workId),id=expected?.editionId===null?null:positiveNamedId(expected?.editionId);
  if(!name||!work||(expected?.editionId!==null&&!id)||!Number.isSafeInteger(expected?.revision)||expected.revision<0)return {ok:false,message:"Enter a valid name."};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {ok:false,message:"Sign in to edit a translation name."};
  const {data:project}=await supabase.from("projects").select("id").eq("slug",slug).maybeSingle();
  if(!project)return {ok:false,message:"Project unavailable."};
  const state=await readNamedProjectTranslations(supabase,project.id,work);
  if(state.state!=="ready"||!state.editable||!state.items[0]?.consistent)return {ok:false,message:"Translation is unavailable for editing."};
  const current=state.items[0];
  if(current.editionId!==id||current.revision!==expected.revision)return {ok:false,message:"Name changed. Reload Project Settings before editing again."};
  const saved=await supabase.rpc("name_project_translation_edition",{p_project:project.id,p_work:work,p_edition_id:id,p_name:name,p_revision:expected.revision});
  const savedId=positiveNamedId(saved.data);
  if(saved.error||!savedId)return {ok:false,message:saved.error?.code==="40001"?"Name changed. Reload Project Settings before editing again.":"Name could not be saved. Your manuscript is unchanged."};
  revalidatePath("/projects/"+encodeURIComponent(slug));
  revalidatePath("/projects/[slug]/commentary/[book]/[chapter]","page");
  return {ok:true,item:{...current,name,editionId:savedId,legacy:false,revision:current.revision+1}};
}

async function saveTranslationMetadata(slug:string,expected:NamedProjectTranslation,raw:NamedTranslationMetadata):Promise<NameSaveResult>{
  "use server";
  const metadata=parseNamedTranslationMetadata(raw?.abbreviation,raw?.editionYear),work=positiveNamedId(expected?.workId),id=positiveNamedId(expected?.editionId);
  if(!raw||!metadata||raw.abbreviation!==metadata.abbreviation||raw.editionYear!==metadata.editionYear||!work||!id||!Number.isSafeInteger(expected?.revision)||expected.revision<1)return {ok:false,message:"Enter valid edition details."};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {ok:false,message:"Sign in to edit edition details."};
  const {data:project}=await supabase.from("projects").select("id").eq("slug",slug).maybeSingle();
  if(!project)return {ok:false,message:"Project unavailable."};
  const state=await readNamedProjectTranslations(supabase,project.id,work);
  if(state.state!=="ready"||!state.editable||!state.items[0]?.consistent||!state.items[0].metadataAvailable)return {ok:false,message:"Edition details are unavailable for editing."};
  const current=state.items[0];
  if(current.editionId!==id||current.revision!==expected.revision||current.name!==expected.name||!current.name)return {ok:false,message:"Edition changed. Reload Project Settings before editing again."};
  const saved=await supabase.rpc("name_project_translation_metadata",{p_project:project.id,p_work:work,p_edition_id:id,p_name:current.name,p_revision:current.revision,p_abbreviation:metadata.abbreviation,p_edition_year:metadata.editionYear});
  if(saved.error||positiveNamedId(saved.data)!==id)return {ok:false,message:saved.error?.code==="40001"?"Edition changed. Reload Project Settings before editing again.":"Could not confirm edition details. Reload and check before trying again."};
  revalidatePath("/projects/"+encodeURIComponent(slug));revalidatePath("/projects/[slug]/commentary/[book]/[chapter]","page");
  return {ok:true,item:{...current,...metadata,revision:current.revision+1}};
}

export async function TranslationSettings({ slug, settings, owner, result, named }: {
  slug: string; settings: ProjectTranslationSettings; owner: boolean; result: unknown; named?:NamedTranslationState;
}) {
  const {supabase,user}=named?.state==="ready"||(owner&&!settings.locked)?await currentUser():{supabase:null,user:null};
  const project=supabase&&user?await supabase.from("projects").select("id").eq("slug",slug).maybeSingle():null;
  const families=supabase&&project?.data?await readProjectTranslationFamilies(supabase,project.data.id):{state:"off" as const};
  const dxtAvailable=Boolean(owner&&!settings.locked&&supabase&&project?.data&&await projectDxtBaseAvailable(supabase,project.data.id));
  // A selected but temporarily disabled base stays visible; selecting it on a
  // different project still requires the database's owner/scope gate.
  const bases=dxtAvailable||settings.edition==="dxt-2026"?[...PROJECT_TRANSLATION_BASES,DXT_PROJECT_TRANSLATION_BASE]:PROJECT_TRANSLATION_BASES;
  return <section id="project-translation" className="grid gap-2" aria-labelledby="project-translation-title">
    <h2 id="project-translation-title" className="font-semibold">Project base translation</h2>
    {settings.locked || !owner ? <p className="text-sm">{projectTranslationBaseLabel(settings.edition)}</p> :
      <form action={chooseTranslation.bind(null, slug)}>
        <SaveSelect label="Base edition" name="edition" initial={settings.edition} descriptionId="project-translation-help"
          options={bases.map(edition=>({value:edition.key,label:edition.label}))} saveLabel="Save base translation" pendingLabel="Saving translation…"/>
      </form>}
    <p id="project-translation-help" className="text-sm text-fg-secondary">
      {settings.locked ? "Locked after the first saved edit." : "The project owner can change this until the first saved edit."}
    </p>
    {result === "saved" && <StatusNotice tone="success">Base translation saved.</StatusNotice>}
    {result === "locked" && <StatusNotice tone="warning">The first edit was saved before the base could change.</StatusNotice>}
    {result === "error" && <StatusNotice tone="error">The base translation could not be changed.</StatusNotice>}
    {named?.state==="ready"&&<section aria-label="Edited translations" className="mt-2 grid min-w-0 gap-3">
      <h3 className="font-semibold">Edited translations</h3>
      {named.items.length===0?<p className="text-sm text-fg-secondary">You name a translation when you save its first edit.</p>:named.items.map(item=>{const family=families.state==="ready"?families.items.find(e=>e.editionId===item.editionId&&e.familyId!==null):undefined;return <div key={family?`${item.workId}:${family.familyId}:${family.familyRevision}`:item.workId} className="grid min-w-0 gap-1"><NamedTranslationName key={JSON.stringify([item.abbreviation??null,item.editionYear??null])} initial={item} save={named.editable&&!family&&families.state!=="unavailable"?saveTranslationName.bind(null,slug):undefined}/><NamedTranslationMetadataDetails key={`${item.editionId}:${item.revision}`} initial={item} save={named.editable&&item.consistent&&families.state!=="unavailable"?saveTranslationMetadata.bind(null,slug):undefined}/></div>;})}
      {families.state==="ready"&&<TranslationFamilySettings slug={slug} items={families.items} editable={families.editable}/>} {families.state==="unavailable"&&<p className="text-sm text-fg-secondary">Shared translation names are temporarily unavailable.</p>}
    </section>}
    {named?.state==="unavailable"&&<p className="text-sm text-fg-secondary">Edited translation names are temporarily unavailable.</p>}
  </section>;
}
