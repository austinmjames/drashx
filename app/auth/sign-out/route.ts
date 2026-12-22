import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { inviteAccountSwitchPath } from "@/lib/invite-sign-out";

export async function POST(request: Request) {
  const form=await request.formData().catch(()=>null);
  const invite=inviteAccountSwitchPath(form?.get("inviteNext"));
  if(form?.has("inviteNext")&&!invite)return NextResponse.redirect(new URL("/projects",request.url),303);
  const supabase = await createClient();
  if(invite){
    const result=supabase?await supabase.auth.signOut({scope:"local"}).catch(()=>null):null;
    // Local sign-out can remove this browser session even when server revocation
    // is unavailable. Inspect only local session presence, not identity or access.
    const session=supabase?await supabase.auth.getSession().catch(()=>null):null;
    const signedOut=Boolean(result&&!result.error)||Boolean(session&&!session.error&&!session.data.session);
    const target=new URL(signedOut?"/login":invite,request.url);
    if(signedOut)target.searchParams.set("next",invite);
    else target.searchParams.set("switch","failed");
    return NextResponse.redirect(target,303);
  }
  if (supabase) await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", request.url), 303);
}
