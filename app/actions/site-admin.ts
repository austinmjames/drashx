"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";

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
