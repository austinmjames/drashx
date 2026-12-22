/** Keep account-specific failures generic; distinguish transport/provider availability
 * without reflecting raw provider messages or whether an email address exists. */
export function loginFailure(error: { status?: number; name?: string } | null | undefined): "credentials" | "unavailable" {
  if (!error) return "unavailable";
  const status = error.status;
  if (error.name === "AuthRetryableFetchError" || status === 0 || status === 429 || (typeof status === "number" && status >= 500)) return "unavailable";
  return "credentials";
}
