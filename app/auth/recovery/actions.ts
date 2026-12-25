"use server";

import { confirmationEmail } from "@/lib/confirmation-resend";
import {
  recoveryPassword, recoveryResetPath, validRecoveryToken,
  type RecoveryRequestResult, type RecoveryResetResult,
} from "@/lib/password-recovery";
import { currentRecoveryConfiguration, isolatedRecoveryClient } from "@/lib/password-recovery-server";

export async function requestPasswordReset(_previous: RecoveryRequestResult, form: FormData): Promise<RecoveryRequestResult> {
  const configured = currentRecoveryConfiguration();
  if (!configured) return "unavailable";
  const email = confirmationEmail(form.get("email"));
  if (!email) return "invalid";
  // One exact provider-allowlisted route, never an address or return path from the form.
  const auth = isolatedRecoveryClient(configured).auth;
  try {
    await auth.resetPasswordForEmail(email, { redirectTo: configured.origin + recoveryResetPath });
  } catch { /* Respond identically to known, unknown, throttled and failed requests. */ }
  return "requested";
}

export async function applyPasswordReset(_previous: RecoveryResetResult, form: FormData): Promise<RecoveryResetResult> {
  const configured = currentRecoveryConfiguration();
  if (!configured) return "invalid-link";
  const token = form.get("token_hash");
  const password = form.get("password");
  const checked = recoveryPassword(password, form.get("confirmation"));
  if (checked !== "valid") return checked;
  if (!validRecoveryToken(token) || typeof password !== "string") return "invalid-link";
  const auth = isolatedRecoveryClient(configured).auth;
  // Only this explicit, locally validated POST may consume a recovery token.
  // Never exchange a signup/magic-link/code or use an existing browser session.
  try {
    const verified = await auth.verifyOtp({ token_hash: token, type: "recovery" });
    if (verified.error || !verified.data.user || !verified.data.session) return "invalid-link";
  } catch { return "invalid-link"; }
  let changed = false;
  try {
    const result = await auth.updateUser({ password });
    changed = !result.error && !!result.data.user;
  } catch { /* The token has been consumed; a new link is required. */ }
  // The session belongs only to the recovery token's account. Revoke its refresh
  // sessions, including the transient recovery session, and do not write cookies.
  try {
    const revoked = await auth.signOut({ scope: changed ? "global" : "local" });
    if (changed && revoked.error) return "changed-signout-incomplete";
  } catch {
    if (changed) return "changed-signout-incomplete";
  }
  return changed ? "changed" : "reset-failed";
}
