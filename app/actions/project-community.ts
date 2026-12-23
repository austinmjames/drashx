'use server';
import {currentUser} from '@/lib/supabase/server';
import {publicProjectIdPattern} from '@/lib/public-project-publication';
import {revalidatePath} from 'next/cache';
export async function followProject(publicId:string,follow:boolean):Promise<boolean>{
 if(!publicProjectIdPattern.test(publicId)||typeof follow!=='boolean')return false;
 const {supabase,user}=await currentUser();if(!supabase||!user)return false;
 const {data,error}=await supabase.rpc('set_project_following',{p_public_id:publicId,p_follow:follow});
 if(error||data!==true)return false;revalidatePath('/published-projects/'+publicId);return true;
}
export async function updateAnnouncement(projectId:number,slug:string,id:string|null,revision:number,mode:'publish'|'delete',title:string,body:string):Promise<boolean>{
 if(!Number.isSafeInteger(projectId)||projectId<1||typeof slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!Number.isSafeInteger(revision)||revision<0||(id!==null&&!publicProjectIdPattern.test(id))||!['publish','delete'].includes(mode)||typeof title!=='string'||typeof body!=='string'||(mode==='publish'&&(!title.trim()||[...title.trim()].length>120||!body.trim()||[...body.trim()].length>2000)))return false;
 const {supabase,user}=await currentUser();if(!supabase||!user)return false;
 const {data,error}=await supabase.rpc('set_project_announcement',{p_project:projectId,p_id:id,p_revision:revision,p_mode:mode,p_title:title,p_body:body});
 if(error||data!==true)return false;revalidatePath('/projects/'+slug);revalidatePath('/published-projects/[publicId]','page');return true;
}
