"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { usernameShape } from "@/lib/username-status";

/** The database refuses anyone who is not a site administrator. */
export async function setReportClosed(report: number, closed: boolean): Promise<{ ok?: true; error?: string }> {
  const failed = { error: "That did not work. Refresh and try again." };
  if (!Number.isSafeInteger(report) || typeof closed !== "boolean") return failed;
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return failed;
  const { data, error } = await supabase.rpc("admin_set_report_closed", { p_report: report, p_closed: closed });
  if (error || data !== true) return failed;
  revalidatePath("/admin"); revalidatePath("/settings");
  return { ok: true };
}

/** Gives or removes the VIP badge by username. The person still chooses whether it shows (#647). */
export async function setVip(username: string, vip: boolean): Promise<{ ok?: true; error?: string }> {
  const failed = { error: "That did not work. Refresh and try again." };
  if (typeof username !== "string" || typeof vip !== "boolean") return failed;
  const handle = username.trim().replace(/^@/, "").toLowerCase(), { supabase, user } = await currentUser();
  if (!supabase || !user) return failed;
  if (!usernameShape.test(handle)) return { error: "Nobody has that username." };
  const { data, error } = await supabase.rpc("admin_set_vip", { p_handle: handle, p_vip: vip });
  if (error) return failed;
  if (data !== true) return { error: "Nobody has that username." };
  revalidatePath("/admin"); revalidatePath(`/people/${handle}`);
  return { ok: true };
}

/** Exact canonical username only. Classification is private and changes reports, not access. */
export async function setInternalAccount(username:string,internal:boolean):Promise<{ok?:true;error?:string}>{
 const failed={error:"That did not work. Refresh and try again."};
 if(typeof username!=="string"||typeof internal!=="boolean")return failed;
 const handle=username.trim().replace(/^@/,"").toLowerCase();
 if(!usernameShape.test(handle))return {error:"Enter an exact username."};
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return failed;
 const {data,error}=await supabase.rpc("admin_set_internal_account",{p_handle:handle,p_internal:internal});
 if(error)return failed;
 if(data!==true)return {error:"Nobody has that exact username."};
 revalidatePath("/admin");
 return {ok:true};
}
