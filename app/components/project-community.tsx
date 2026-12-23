import {currentUser} from '@/lib/supabase/server';
import {decodePublicCommunity,decodeManagedCommunity} from '@/lib/project-community';
import {AnnouncementList,FollowProject,ManageAnnouncements} from './project-community-controls';
export async function ProjectCommunity({publicId}:{publicId:string}){
 const {supabase,user}=await currentUser();if(!supabase)return null;
 const {data,error}=await supabase.rpc('read_project_community',{p_public_id:publicId});const result=error?null:decodePublicCommunity(data);if(!result)return null;
 return <section className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4" aria-label="Project announcements"><header className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Announcements</h2><FollowProject publicId={publicId} following={result.following} available={result.can_follow} signedIn={!!user}/></header><AnnouncementList entries={result.announcements}/></section>;
}
export async function ProjectAnnouncementManager({projectId,slug}:{projectId:number;slug:string}){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc('my_project_community',{p_project:projectId});const result=error?null:decodeManagedCommunity(data);if(!result)return null;
 return <ManageAnnouncements projectId={projectId} slug={slug} entries={result.announcements} published={result.published}/>;
}
