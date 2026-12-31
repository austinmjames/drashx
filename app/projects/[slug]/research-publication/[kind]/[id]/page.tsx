import { pageFrame } from "@/app/components/page-frame";
import { StatusNotice } from "@/app/components/status-notice";
import { PageHeader } from "@/app/components/page-header";
import {Suspense} from "react";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {ProjectLoading} from "@/app/components/project-loading";
import {ResearchPublicationView} from "@/app/components/research-publication-view";
import {decodeResearchSnapshot,researchIdPattern,researchKind} from "@/lib/public-research";
import {publicResearchPath} from "@/lib/public-research-share";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {siteUrl} from "@/lib/site-url";
import {ResearchPublishButton} from "./publish-button";
export const metadata={title:"Publish research · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{slug:string;kind:string;id:string}>;searchParams:Promise<{result?:string}>};
async function Content({params,searchParams}:Props){
 const {slug,kind,id}=await params;
 const {result}=await searchParams;
 if(!researchKind(kind)||!researchIdPattern.test(id))notFound();
 const path=`/projects/${encodeURIComponent(slug)}/research-publication/${kind}/${id}`;
 const back=`/projects/${encodeURIComponent(slug)}/${kind==="map"?"maps":"timelines"}`;
 const {supabase,user}=await currentUser();
 if(!supabase||!user)redirect("/login?next="+encodeURIComponent(path));
 const {data:project}=await supabase.from("projects").select("id,owner_id").eq("slug",slug).maybeSingle();
 if(!project||project.owner_id!==user.id)notFound();
 const {data,error}=await supabase.rpc("my_research_publication",{p_project:project.id,p_kind:kind,p_id:id});
 if(error||!data||typeof data.enabled!=="boolean"||!Number.isSafeInteger(data.revision))notFound();
 const preview=decodeResearchSnapshot(kind,data.preview),published=decodeResearchSnapshot(kind,data.published);
 const publicId=typeof data.publicId==="string"&&researchIdPattern.test(data.publicId)?data.publicId:null;
 if(!preview&&!publicId)notFound();
 const appEnabled=process.env.DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED==="1"&&(kind==="map"?process.env.DRASHX_PROJECT_MAPS_ENABLED==="1":process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1");
 const canPublish=appEnabled&&data.enabled&&!!preview;
 const projectId=project.id,revision=data.revision,reviewed=data.preview;
 async function publish(form:FormData){
  "use server";
  const mode=form.get("mode");
  if(mode!=="publish"&&mode!=="withdraw")redirect(path+"?result=failed");
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next="+encodeURIComponent(path));
  if(mode==="publish"&&(!canPublish||process.env.DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED!=="1"||!decodeResearchSnapshot(kind as "map"|"timeline",reviewed)))redirect(path+"?result=failed");
  const {data,error}=await supabase.rpc("set_research_publication",{p_project:projectId,p_kind:kind,p_id:id,p_revision:revision,p_reviewed:mode==="publish"?reviewed:null,p_publish:mode==="publish"});
  redirect(path+"?result="+(!error&&data===true?(mode==="publish"?"published":"withdrawn"):"failed"));
 }
 return <main className={pageFrame()}><PageHeader title={`Publish ${kind}`} back={{href:back,label:"Back to research"}}/>
 {result&&(result==="failed"?<StatusNotice tone="error" retry>Could not update publication. Reload and review the latest version.</StatusNotice>:<StatusNotice tone="success">{result==="published"?"Public snapshot saved.":"Public access removed."}</StatusNotice>)}
 <section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">{publicId?"Publication":"Private research"}</h2>{publicId&&<><Link prefetch={false} className="min-h-11 wrap-anywhere underline text-fg-primary" href={`/published-research/${publicId}`}>{siteUrl()}/published-research/{publicId}</Link>{published&&preview&&published.sourceRevision!==preview.sourceRevision&&<p className="text-sm">The public snapshot is an earlier version. Review and publish again to update it.</p>}{published&&appEnabled&&<div><PublishedWorkShareButton url={siteUrl()+publicResearchPath(publicId)} workKind={kind}/></div>}<form action={publish}><ResearchPublishButton mode="withdraw" label="Remove public access"/></form></>}
 {!canPublish&&<p className="text-sm text-fg-secondary">Publishing is unavailable until the feature and public project page are enabled and the source evidence is valid.</p>}</section>
 {preview&&<><p className="text-sm text-fg-secondary">Preview exactly what anyone with the link can see. Private notes, private source links and collaborator details are excluded.</p><ResearchPublicationView snapshot={preview}/></>}
 {canPublish&&<form className="grid gap-3 rounded-2xl bg-md-surface-container p-4" action={publish}><p className="text-sm">Publishing confirms that you reviewed these exact fields and have permission to make them public. The project must remain public. You can remove access later, but previously shared copies may remain.</p><ResearchPublishButton mode="publish" label={publicId?"Publish reviewed update":"Publish reviewed snapshot"}/></form>}
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content {...props}/></Suspense>}
