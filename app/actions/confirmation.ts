"use server";

import { confirmationEmail, confirmationResendRedirect, type ConfirmationResendResult } from "@/lib/confirmation-resend";
import { siteUrl } from "@/lib/site-url";
import { stagingQaIdentity } from "@/lib/staging-qa-identity.mjs";
import { createClient } from "@/lib/supabase/server";

export async function resendConfirmation(_previous: ConfirmationResendResult, form: FormData): Promise<ConfirmationResendResult> {
  const email = confirmationEmail(form.get("email"));
  if (!email) return "invalid";
  const supabase = await createClient();
  if (!supabase) return "unavailable";
  const stage = stagingQaIdentity(process.env, process.env.NEXT_PUBLIC_DRASHX_QA_BUILD_COMMIT);
  const origin = stage ? `https://${stage.host}` : siteUrl();
  // GoTrue governs signup only and enforces email/request rate limits. Never
  // distinguish unknown, already-confirmed, throttled or other account-specific
  // outcomes; no account existence or provider detail is returned to the page.
  await supabase.auth.resend({type:"signup", email, options:{emailRedirectTo:confirmationResendRedirect(origin,form.get("next"))}}).catch(()=>null);
  return "requested";
}
