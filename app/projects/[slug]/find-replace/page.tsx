import {Suspense} from 'react';
import {notFound,redirect} from 'next/navigation';
import {loadProjectMembership} from '@/lib/project-membership';
import {projectAccessFor} from '@/lib/project-access';
import {currentUser} from '@/lib/supabase/server';
import {readNamedProjectTranslations} from '@/lib/named-project-translations-server';
import {ProjectLoading} from '@/app/components/project-loading';
import {PageBackLink,pageBackTitleRowClass} from '@/app/components/page-back-link';
import {FindReplaceClient} from './find-replace-client';
export default function Page({params}:{params:Promise<{slug:string}>}){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>}
async function Content({params}:{params:Promise<{slug:string}>}){
 if(process.env.DRASHX_MANUSCRIPT_REPLACE_ENABLED!=='1')notFound();const {slug}=await params,{supabase,user}=await currentUser();
 if(!supabase||!user)redirect(`/login?next=/projects/${encodeURIComponent(slug)}/find-replace`);
 const {data:project}=await supabase.from('projects').select('id,title').eq('slug',slug).maybeSingle();if(!project||(await supabase.rpc('manuscript_replace_available')).data!==true)notFound();
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);if(!membership)notFound();const access=projectAccessFor(membership);if(!access.allows('edit_translation')&&!access.allows('edit_commentary'))notFound();
 const named=await readNamedProjectTranslations(supabase,project.id);if(named.state!=='ready')notFound();
 const editions=named.items.filter(e=>e.editionId!==null&&e.consistent);const {data:books}=await supabase.from('books').select('id,title,work_id').in('work_id',editions.length?editions.map(e=>e.workId):[-1]).order('sort_order');
 const recent=await supabase.rpc('manuscript_replace_recent',{p_project:project.id});const r=recent.data;
 const initialReceipt=!recent.error&&r&&typeof r.batch==='string'&&Number.isSafeInteger(r.workId)&&Number.isSafeInteger(r.editionId)&&Number.isSafeInteger(r.records)&&r.records>0?{request:{workId:r.workId,editionId:r.editionId},batch:r.batch,count:r.records,records:true}:null;
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 gap-4 px-4 py-6 sm:px-6"><header className={pageBackTitleRowClass}><PageBackLink href={`/projects/${encodeURIComponent(slug)}?tab=settings`} label="Back to project settings"/><h1 className="text-2xl font-semibold">Find &amp; Replace</h1></header><FindReplaceClient slug={slug} title={project.title} editions={editions} books={books??[]} initialReceipt={initialReceipt}/></main>;
}
