export const SETTINGS_ACCOUNT_HREF = "/settings?section=account#account";

const errors = new Set(["name", "long", "save", "not-configured"]);
const passwordStates = new Set(["invalid", "mismatch", "same", "verify", "update", "saved"]);

export type AccountSearchParams = Record<string, string | string[] | undefined>;

export function accountResult(params: AccountSearchParams) {
  return {
    error: typeof params.error === "string" && errors.has(params.error) ? params.error : undefined,
    saved: params.saved === "1" ? "1" : undefined,
    accountSaveFailed: params.accountSaveFailed === "1" ? "1" : undefined,
    password: typeof params.password === "string" && passwordStates.has(params.password) ? params.password : undefined,
  };
}

export function settingsAccountHref(params: AccountSearchParams = {}) {
  const { error, saved, password, accountSaveFailed } = accountResult(params);
  const query = new URLSearchParams({ section: password ? "security" : "account" });
  if (error) query.set("error", error);
  if (saved) query.set("saved", saved);
  if (password) query.set("password", password);
  if (accountSaveFailed && (error || (password && password !== "saved"))) query.set("accountSaveFailed", accountSaveFailed);
  return `/settings?${query}#${password ? "password" : "account"}`;
}

export function settingsAccountLoginHref() {
  return `/login?next=${encodeURIComponent(SETTINGS_ACCOUNT_HREF)}`;
}
