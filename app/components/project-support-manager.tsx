import {currentUser} from '@/lib/supabase/server';
import {decodeProjectSupportState} from '@/lib/project-support';
import {ProjectSupportSettings} from './project-support-settings';
export async function ProjectSupportManager({projectId,slug}:{projectId:number;slug:string}){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc('my_project_support',{p_project:projectId});const state=error?null:decodeProjectSupportState(data);if(!state)return null;
 return <ProjectSupportSettings key={state.revision} projectId={projectId} slug={slug} state={state}/>;
}
