"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {pathAfterAcceptance} from "@/lib/legal";
import {currentAgreementDocuments} from "@/lib/privacy-publication";
import {createClient} from "@/lib/supabase/server";
import {supabaseEnv} from "@/lib/supabase/env";
import {availableSocialProviders,currentSocialOrigin} from "@/lib/social-auth-server";
import {socialCallbackPath,socialCookieOptions,socialFailurePath,socialIntentCookie,socialIntentMaxAge,socialFlowId,socialNextPath,socialProvider,socialSource,validAuthorizeUrl,type SocialIntent} from "@/lib/social-auth";

export async function startSocialSignIn(form:FormData){
 const source=socialSource(form.get("source")),next=socialNextPath(pathAfterAcceptance(String(form.get("next")??""))),provider=socialProvider(form.get("provider"));
 const fail=(error:"unavailable"|"failed"|"referral")=>redirect(socialFailurePath(source,next,error));
 // No OAuth signup referral attribution without a trusted registration binding.
 if(form.get("referral_present")==="yes")return fail("referral");
 const origin=await currentSocialOrigin();
 if(!provider||!origin||!(await availableSocialProviders()).includes(provider))return fail("unavailable");
 const supabase=await createClient();if(!supabase)return fail("unavailable");
 const {data:auth,error:authError}=await supabase.auth.getUser();
 if(authError&&authError.name!=="AuthSessionMissingError")return fail("unavailable");
 // Do not switch or link a currently signed-in account implicitly.
 if(auth.user)redirect(next);
 const [documents,identity]=await Promise.all([currentAgreementDocuments(supabase),supabase.rpc("collaboration_identity_available")]);
 if(!documents||identity.error||identity.data!==true)return fail("unavailable");
 const nonce=crypto.randomUUID();
 const callback=new URL(socialCallbackPath,origin);callback.searchParams.set("nonce",nonce);
 let authorize:string|null=null,flowId:string|null=null;
 try{
  const response=await supabase.auth.signInWithOAuth({provider,options:{redirectTo:callback.href,skipBrowserRedirect:true}});
  flowId=!response.error&&typeof response.data.flowId==="string"?socialFlowId(response.data.flowId)??null:null;
  authorize=response.error||!flowId?null:validAuthorizeUrl(response.data.url,supabaseEnv().url,provider,callback.href,flowId);
 }catch{}
 if(!authorize||!flowId)return fail("failed");
 const intent:SocialIntent={nonce,provider,source,next,origin,startedAt:Date.now(),flowId};
 const store=await cookies();
 store.set(socialIntentCookie,JSON.stringify(intent),{...socialCookieOptions,maxAge:socialIntentMaxAge});
 redirect(authorize);
}
