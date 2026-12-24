import {cache} from 'react';
import {readProjectDiscussionSummaries} from '@/lib/project-announcement-discussion-server';
import {currentUser} from '@/lib/supabase/server';
import {decodePublicCommunity,decodeManagedCommunity} from '@/lib/project-community';
import {AnnouncementList,FollowProject,ManageAnnouncements} from './project-community-controls';
const readCommunity=cache(async(publicId:string)=>{
 const {supabase,user}=await currentUser();if(!supabase)return null;
 const {data,error}=await supabase.rpc('read_project_community',{p_public_id:publicId});const result=error?null:decodePublicCommunity(data);return result?{...result,signedIn:!!user}:null;
});
export async function PublicProjectFollow({publicId}:{publicId:string}){
 const result=await readCommunity(publicId);if(!result)return null;
 return <FollowProject publicId={publicId} following={result.following} available={result.can_follow} signedIn={result.signedIn}/>;
}
export async function ProjectCommunity({publicId}:{publicId:string}){
 const [result,summaries]=await Promise.all([readCommunity(publicId),readProjectDiscussionSummaries(publicId)]);if(!result||!result.announcements.length)return null;
 return <aside className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4 lg:col-start-2 lg:row-start-1" role="region" aria-label="Project announcements"><h2 className="text-base font-semibold"><span className="lg:hidden">Latest update</span><span className="hidden lg:inline">Project updates</span></h2><AnnouncementList entries={result.announcements} publicId={publicId} summaries={summaries} signedIn={result.signedIn}/></aside>;
}
export async function ProjectAnnouncementManager({projectId,slug}:{projectId:number;slug:string}){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc('my_project_community',{p_project:projectId});const result=error?null:decodeManagedCommunity(data);if(!result)return null;
 return <ManageAnnouncements projectId={projectId} slug={slug} entries={result.announcements} published={result.published}/>;
}
