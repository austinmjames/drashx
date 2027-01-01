import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import {Suspense} from 'react';
import {notFound,redirect} from 'next/navigation';
import {connection} from 'next/server';
import {loadProjectMembership} from '@/lib/project-membership';
import {projectAccessFor} from '@/lib/project-access';
import {currentUser} from '@/lib/supabase/server';
import {editableWorkSlugs} from '@/lib/named-project-translations';
import {readNamedProjectTranslations} from '@/lib/named-project-translations-server';
import {ProjectLoading} from '@/app/components/project-loading';
import {FindReplaceClient} from './find-replace-client';
export default function Page({params}:{params:Promise<{slug:string}>}){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>}
async function Content({params}:{params:Promise<{slug:string}>}){
 // Evaluate the request-time switch before producing a gated response, not a cached build-time 404.
 await connection();
 if(process.env.DRASHX_MANUSCRIPT_REPLACE_ENABLED!=='1')notFound();const {slug}=await params,{supabase,user}=await currentUser();
 if(!supabase||!user)redirect(`/login?next=/projects/${encodeURIComponent(slug)}/find-replace`);
 const {data:project}=await supabase.from('projects').select('id,title').eq('slug',slug).maybeSingle();if(!project||(await supabase.rpc('manuscript_replace_available')).data!==true)notFound();
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);if(!membership)notFound();const access=projectAccessFor(membership);if(!access.allows('edit_translation')&&!access.allows('edit_commentary'))notFound();
 // The database says which texts can be translated. Any other text is left out here and refused there.
 const open=await supabase.rpc('editable_translation_works');
 const slugs=editableWorkSlugs(open.data);if(open.error||!slugs)notFound();
 const {data:works,error:worksError}=await supabase.from('works').select('id,slug').in('slug',slugs).order('sort_order');
 if(worksError||!works)notFound();
 const named=await Promise.all(works.map(w=>readNamedProjectTranslations(supabase,project.id,w.id)));
 if(named.some(n=>n.state!=='ready'))notFound();
 const editions=named.flatMap(n=>n.state==='ready'?n.items:[]).filter(e=>e.consistent&&(e.editionId!==null||access.allows('edit_translation')));const {data:books}=await supabase.from('books').select('id,title,work_id').in('work_id',editions.length?editions.map(e=>e.workId):[-1]).order('sort_order');
 const recent=await supabase.rpc('manuscript_replace_recent',{p_project:project.id});const r=recent.data;
 const initialReceipt=!recent.error&&r&&typeof r.batch==='string'&&Number.isSafeInteger(r.workId)&&Number.isSafeInteger(r.editionId)&&Number.isSafeInteger(r.records)&&r.records>0?{request:{workId:r.workId,editionId:r.editionId},batch:r.batch,count:r.records,records:true}:null;
 return <main className={pageFrame()}><PageHeader title="Find &amp; Replace" back={{href:`/projects/${encodeURIComponent(slug)}?tab=settings`,label:"Back to project settings"}}/><FindReplaceClient slug={slug} projectTitle={project.title} canEditTranslation={access.allows("edit_translation")} editions={editions} books={books??[]} initialReceipt={initialReceipt} initialReceiptUnavailable={Boolean(recent.error||r!==null&&!initialReceipt)}/></main>;
}
