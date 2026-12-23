export type SignupResult =
  | { kind: "idle" | "invalid" | "terms" | "policy-changed" | "name" | "long" | "display-name" | "avatar" | "unavailable" | "throttle" | "delivery" }
  | { kind: "cooldown"; seconds: number };

export function signupFailure(error: { code?: string; status?: number; message?: string }): SignupResult {
  const { code, status, message = "" } = error;
  if (status === 429 || code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    // Supabase's per-address hold includes an exact duration. A project-wide limit does not.
    const seconds = Number(/\byou can only request this after (\d{1,4}) seconds?\b/i.exec(message)?.[1]);
    if (code !== "over_request_rate_limit" && Number.isSafeInteger(seconds) && seconds >= 1 && seconds <= 900) return { kind: "cooldown", seconds };
    return { kind: "throttle" };
  }
  if (code === "weak_password" || code === "email_address_invalid" || code === "validation_failed") {
    return { kind: "invalid" };
  }
  if (code === "email_address_not_authorized" || code === "email_send_failed" ||
    /\berror sending (?:the )?confirmation email\b/i.test(message)) {
    return { kind: "delivery" };
  }
  return { kind: "unavailable" };
}

export function signupResultFromQuery(error: unknown): SignupResult {
  if (error === "invalid" || error === "terms" || error === "policy-changed" || error === "name" || error === "long" || error === "display-name" || error === "avatar" || error === "throttle" || error === "delivery" || error === "not-configured") {
    return { kind: error === "not-configured" ? "unavailable" : error };
  }
  return { kind: error ? "unavailable" : "idle" };
}

export function signupNextPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
    value.includes("\\") || /[\r\n\t]/.test(value)) return "/projects";
  return value;
}
