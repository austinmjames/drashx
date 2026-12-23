'use server';
import {currentUser} from '@/lib/supabase/server';
import {projectSupportUrl} from '@/lib/project-support';
import {revalidatePath} from 'next/cache';
export async function saveProjectSupport(projectId:number,slug:string,revision:number,input:string):Promise<boolean>{
 if(!Number.isSafeInteger(projectId)||projectId<1||typeof slug!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!Number.isSafeInteger(revision)||revision<0)return false;
 const url=projectSupportUrl(input);if(url===null)return false;
 const {supabase,user}=await currentUser();if(!supabase||!user)return false;
 const {data,error}=await supabase.rpc('set_project_support',{p_project:projectId,p_revision:revision,p_url:url});
 if(error||data!==true)return false;
 revalidatePath('/projects/'+slug);revalidatePath('/published-projects/[publicId]','page');return true;
}
