import Link from "next/link";
import {currentUser} from "@/lib/supabase/server";
import {actionButtonClass} from "@/app/components/action-button";
import {decodeWaitlistStatus} from "@/lib/pro-waitlist";
import {ProWaitlistForm} from "./pro-waitlist-form";
/** Fail closed on missing migration or disabled collection; an existing
 * member can still withdraw even when new joins are disabled. */
export async function ProWaitlistEntry(){
 const {supabase,user}=await currentUser();if(!supabase)return null;
 const result=await supabase.rpc("my_pro_waitlist"),status=result.error?null:decodeWaitlistStatus(result.data);
 if(!status||(!status.available&&!status.joined))return null;
 if(user)return <ProWaitlistForm status={status}/>;
 if(!status.available)return null;
 return <section id="pro-waitlist" aria-label="Pro waitlist" className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3">
  <p className="font-medium">Interested in Pro?</p>
  <p className="text-sm text-fg-secondary">Sign in to join the early-access waitlist. No payment or subscription.</p>
  <Link prefetch={false} href="/login?next=%2Fpricing%23pro-waitlist" className={actionButtonClass("primary")+" self-start"}>Join the Pro Waitlist</Link>
 </section>;
}
