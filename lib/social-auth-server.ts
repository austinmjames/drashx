import "server-only";
import {requestOrigin} from "./origin";
import {supabaseEnv} from "./supabase/env";
import {allowedSocialOrigin,socialProviderSettings,socialProviders,type SocialProvider} from "./social-auth";

export function configuredSocialProviders():SocialProvider[]{
 return socialProviders.filter(p=>p==="google"?process.env.DRASHX_AUTH_GOOGLE_ENABLED==="1":process.env.DRASHX_AUTH_FACEBOOK_ENABLED==="1");
}
export async function currentSocialOrigin(){
 return allowedSocialOrigin(await requestOrigin(),process.env.DRASHX_SOCIAL_AUTH_ORIGINS);
}
/** Both our deliberate feature gate and the Auth project's actual provider
 * config must be true. No auth/settings request at all while flags are off. */
export async function availableSocialProviders():Promise<SocialProvider[]>{
 const flags=configuredSocialProviders(),{configured,url,key}=supabaseEnv();
 if(!flags.length||!configured||!await currentSocialOrigin())return [];
 try{
  const endpoint=new URL("/auth/v1/settings",url);
  const result=await fetch(endpoint,{headers:{apikey:key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3000)});
  return result.ok?socialProviderSettings(await result.json(),flags):[];
 }catch{return [];}
}
