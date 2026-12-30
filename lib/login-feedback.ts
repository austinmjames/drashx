/** Keep account-specific failures generic; distinguish transport/provider availability
 * without reflecting raw provider messages or whether an email address exists. */
export function loginFailure(error: { status?: number; name?: string; code?: string } | null | undefined): "credentials" | "unavailable" | "unconfirmed" {
  if (!error) return "unavailable";
  const status = error.status;
  if (error.name === "AuthRetryableFetchError" || status === 0 || status === 429 || (typeof status === "number" && status >= 500)) return "unavailable";
  // Only the explicit password sign-in response qualifies, never provider message text.
  if (error.code === "email_not_confirmed") return "unconfirmed";
  return "credentials";
}
