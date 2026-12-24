import {clearAuthCookiesAtScopes} from "@supabase/ssr";
import {supabaseEnv} from "@/lib/supabase/env";
import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {destinationAfterSignIn,loadAcceptanceGate} from "@/lib/legal-gate";
import {availableSocialProviders,currentSocialOrigin} from "@/lib/social-auth-server";
import {parseSocialIntent,socialAuthCode,socialCookieOptions,socialFailurePath,socialFlowId,socialIntentCookie,socialNextPath,verifiedSocialIdentity,type SocialError} from "@/lib/social-auth";

export async function GET(request:Request){
 const origin=await currentSocialOrigin();
 if(!origin)return new NextResponse("Social sign-in is unavailable.",{status:400,headers:{"Cache-Control":"no-store"}});
 const url=new URL(request.url),store=await cookies(),intent=parseSocialIntent(store.get(socialIntentCookie)?.value);
 const fail=(error:SocialError)=>NextResponse.redirect(new URL(socialFailurePath(intent?.source??"login",intent?.next??"/projects",error),origin));
 if(!intent||intent.origin!==origin||url.searchParams.getAll("nonce").length!==1||url.searchParams.get("nonce")!==intent.nonce)return fail("expired");
 // Consume once before any token exchange; a simultaneous repeat additionally
 // fails Supabase's one-use authorization-code/PKCE check. No client next URL.
 store.set(socialIntentCookie,"",{...socialCookieOptions,maxAge:0});
 if(!(await availableSocialProviders()).includes(intent.provider))return fail("unavailable");
 if(url.searchParams.has("error"))return fail(url.searchParams.get("error")==="access_denied"?"cancelled":"failed");
 const code=socialAuthCode(url.searchParams.get("code")),flowId=socialFlowId(url.searchParams.get("sb_flow_id"));
 if(!code||flowId===null||flowId!==undefined&&flowId!==intent.flowId||url.searchParams.getAll("code").length!==1||url.searchParams.getAll("sb_flow_id").length>1)return fail("failed");
 const supabase=await createClient();if(!supabase)return fail("unavailable");
 const {data:existing,error:existingError}=await supabase.auth.getUser();
 if(existingError&&existingError.name!=="AuthSessionMissingError")return fail("unavailable");
 if(existing.user)return fail("expired"); // Another tab signed in: do not switch accounts.
 let exchanged=false;
 async function rejectNewSession(){
  // There was no pre-existing account session at this point. Revocation is
  // best effort; explicitly clear only this project's session chunks even
  // if the Auth logout endpoint is unavailable.
  try{await supabase!.auth.signOut({scope:"local"});}catch{}
  const storageKey="sb-"+new URL(supabaseEnv().url).hostname.split(".")[0]+"-auth-token";
  await clearAuthCookiesAtScopes({storageKey,scopes:[{path:"/"}],getAll:()=>store.getAll(),setAll:entries=>{for(const {name,value,options} of entries)store.set(name,value,options);}});
 }
 try{
  const exchange=await supabase.auth.exchangeCodeForSession(code,{flowId:intent.flowId});
  if(exchange.error||!exchange.data.session||!exchange.data.user)return fail("failed");
  exchanged=true;
  // Rebuild the Supabase session with only its access/refresh pair. This
  // intentionally discards Google/Facebook access/refresh tokens returned
  // by OAuth; no external API scope or provider profile is published.
  const clean=await supabase.auth.setSession({access_token:exchange.data.session.access_token,refresh_token:exchange.data.session.refresh_token});
  const {data:verified,error}=await supabase.auth.getUser();
  if(clean.error||!clean.data.session||clean.data.session.provider_token||clean.data.session.provider_refresh_token||error||
   verified.user?.id!==exchange.data.user.id||!verifiedSocialIdentity(verified.user,intent.provider)){
   await rejectNewSession();return fail("identity");
  }
  // Never infer legal consent from provider-supplied metadata. Existing legal
  // and account-details gates stay authoritative before public interactions.
  const user=verified.user!;
  const gate=await loadAcceptanceGate(supabase,user.id);
  if(gate.state!=="current")return NextResponse.redirect(new URL("/legal/accept?"+new URLSearchParams({next:intent.next}),origin));
  const destination=await destinationAfterSignIn(supabase,user,intent.next);
  // destinationAfterSignIn may legitimately return a freshly generated legal or
  // account-details gate; validate same origin without discarding those gates.
  const target=new URL(destination,origin);
  if(target.origin!==origin||!destination.startsWith("/")||destination.startsWith("//"))return NextResponse.redirect(new URL(socialNextPath(intent.next),origin));
  return NextResponse.redirect(target);
 }catch{
  if(exchanged)await rejectNewSession().catch(()=>{});
  return fail("failed");
 }
}
