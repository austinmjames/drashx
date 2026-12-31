import {cache} from 'react';
import {actionButtonClass} from './action-button';
import {PendingRouteLink} from './pending-route-link';
import {readProjectDiscussionSummaries} from '@/lib/project-announcement-discussion-server';
import {currentUser} from '@/lib/supabase/server';
import {decodePublicCommunity,decodeManagedCommunity} from '@/lib/project-community';
import {publicProjectIdPattern} from '@/lib/public-project-publication';
import {AnnouncementList,FollowProject,ManageAnnouncements,ProjectUpdateManagementLink} from './project-community-controls';
const readCommunity=cache(async(publicId:string)=>{
 const {supabase,user}=await currentUser();if(!supabase)return null;
 const {data,error}=await supabase.rpc('read_project_community',{p_public_id:publicId});const result=error?null:decodePublicCommunity(data);return result?{...result,signedIn:!!user}:null;
});
export async function PublicProjectFollow({publicId,callToAction=false}:{publicId:string;callToAction?:boolean}){
 const result=await readCommunity(publicId);if(!result)return null;
 return <FollowProject publicId={publicId} following={result.following} available={result.can_follow} signedIn={result.signedIn} callToAction={callToAction}/>;
}
/** A reader who chose to follow can stay in the project, with no creation gate. */
export async function PublicProjectWritingPrompt({publicId}:{publicId:string}){
 const result=await readCommunity(publicId);if(!result?.signedIn||!result.following)return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 // A fulfilled, empty result is required; a failed check must not trigger promotion.
 const {data,error}=await supabase.from("project_members").select("project_id").eq("user_id",user.id).limit(1);
 if(error||!Array.isArray(data)||data.length)return null;
 return <PendingRouteLink href="/projects/new" className={actionButtonClass("quiet")+" w-fit"}>Start your own commentary</PendingRouteLink>;
}
export async function ProjectCommunity({publicId}:{publicId:string}){
 const [result,summaries]=await Promise.all([readCommunity(publicId),readProjectDiscussionSummaries(publicId)]);if(!result||!result.announcements.length)return null;
 return <aside className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4" role="region" aria-label="Project announcements"><h2 className="text-base font-semibold"><span className="lg:hidden">Latest update</span><span className="hidden lg:inline">Project updates</span></h2><AnnouncementList entries={result.announcements} publicId={publicId} summaries={summaries} signedIn={result.signedIn}/></aside>;
}
const readManagedCommunity=cache(async(projectId:number)=>{
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc('my_project_community',{p_project:projectId});return error?null:decodeManagedCommunity(data);
});

/** Keep the newest update in the dashboard's reading order. Management stays
 * in its existing disclosure. Only administrators read managed (including
 * hidden) updates, and everyone else reads the already-approved public feed. */
export async function ProjectLatestUpdate({projectId,canManage,publicPath}:{projectId:number;canManage:boolean;publicPath:string|null}){
 const managed=canManage?await readManagedCommunity(projectId):null;
 const publicId=publicPath?.startsWith('/published-projects/')?publicPath.slice('/published-projects/'.length):'';
 const approved=!managed&&publicProjectIdPattern.test(publicId)?await readCommunity(publicId):null;
 const entry=(managed??approved)?.announcements[0];
 if(!entry)return null;
 return <aside data-project-latest-update aria-labelledby="project-latest-update-heading" className="grid min-w-0 content-start gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4 lg:col-start-2 lg:row-start-1">
  <h2 id="project-latest-update-heading" className="text-base font-semibold">Latest update</h2>
  <><div className="flex flex-wrap items-baseline justify-between gap-1"><h3 dir="auto" className="min-w-0 font-medium wrap-anywhere">{entry.title}</h3>{managed&&<span className="rounded-full bg-surface px-2 py-0.5 text-xs text-fg-secondary">{entry.active&&managed.published?'Public':'Hidden'}</span>}</div>
  <time dateTime={entry.updated_at} className="text-xs text-fg-secondary">{new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(entry.updated_at))}</time>
  <p dir="auto" className="line-clamp-3 whitespace-pre-wrap wrap-anywhere text-sm text-fg-secondary">{entry.body}</p></>
  {managed&&<ProjectUpdateManagementLink/>}
  {!managed&&approved&&entry&&publicPath&&<PendingRouteLink href={publicPath+"#announcement-"+entry.id} className={actionButtonClass("quiet")+" -ms-4 w-fit"}>Read update</PendingRouteLink>}
 </aside>;
}
export async function ProjectAnnouncementManager({projectId,slug}:{projectId:number;slug:string}){
 const result=await readManagedCommunity(projectId);if(!result)return null;
 return <ManageAnnouncements projectId={projectId} slug={slug} entries={result.announcements} published={result.published}/>;
}
