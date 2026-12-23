'use server';
import {currentUser} from '@/lib/supabase/server';
import {decodeTimeline,validEvents,type TimelineEvent} from '@/lib/project-timelines';
export async function saveProjectTimeline(slug:string,id:string|null,revision:number,title:string,events:TimelineEvent[],mode:'save'|'delete'='save'){
 if(process.env.DRASHX_PROJECT_TIMELINES_ENABLED!=='1'||typeof slug!=='string'||slug.length>150||!Number.isSafeInteger(revision)||revision<0||!['save','delete'].includes(mode)||typeof title!=='string'||title.length>240||!validEvents(events))return {ok:false as const,error:'Invalid timeline.'};
 const {supabase,user}=await currentUser();if(!supabase||!user)return {ok:false as const,error:'Sign in to continue.'};
 const {data:project}=await supabase.from('projects').select('id').eq('slug',slug).maybeSingle();if(!project)return {ok:false as const,error:'Timeline unavailable.'};
 const {data,error}=await supabase.rpc('set_project_timeline',{p_project:project.id,p_id:id,p_revision:revision,p_mode:mode,p_title:title,p_events:events});
 if(error)return {ok:false as const,error:error.code==='40001'?'This timeline changed. Reload before editing again; your current draft is unchanged.':'Timeline could not be saved.'};
 if(mode==='delete')return data?.deleted===true?{ok:true as const,deleted:true as const}:{ok:false as const,error:'Timeline could not be removed.'};
 const item=decodeTimeline(data);return item?{ok:true as const,item}:{ok:false as const,error:'Timeline was not confirmed.'};
}
