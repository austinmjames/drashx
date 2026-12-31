"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { accountControlClass, authenticationButtonClass } from "@/app/components/account-fields";
import { StatusLine } from "@/app/components/status-line";
import { StatusNotice } from "@/app/components/status-notice";
import { Mail } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { requestPasswordReset } from "./actions";
import type { RecoveryRequestResult } from "@/lib/password-recovery";

export function RecoveryRequestForm() {
  const [result, submit, pending] = useActionState<RecoveryRequestResult, FormData>(requestPasswordReset, "idle");
  const [email, setEmail] = useState("");
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  return <form action={submit} className="flex w-full flex-col gap-4" onSubmit={event => {
    if (pending || wait > 0) { event.preventDefault(); return; }
    setEmail(String(new FormData(event.currentTarget).get("email") ?? ""));
    setWait(60);
  }}>
    <label className="flex flex-col gap-1 text-sm font-medium">Email
      <input name="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        aria-invalid={result === "invalid" || undefined} aria-describedby={result === "invalid" ? "recovery-problem" : undefined} className={accountControlClass} value={email} onChange={event => setEmail(event.target.value)} readOnly={pending} />
    </label>
    {result === "requested" ? <div role="status" className="rounded-xl bg-md-surface-container p-3 text-sm leading-6 text-fg-secondary">
      If the address has an account, check your inbox and spam for a reset link. If nothing arrives, wait and try again, or <a className="underline" href="mailto:support@drashx.com">contact support</a>.
    </div> : result === "invalid" ? <StatusLine error id="recovery-problem">Enter a valid email address.</StatusLine> :
      result === "unavailable" ? <StatusNotice tone="warning">Password recovery is temporarily unavailable. Try again later.</StatusNotice> : null}
    <button type="submit" className={authenticationButtonClass} disabled={pending || wait > 0} aria-busy={pending || undefined}>
      <ButtonProgress pending={pending}><Mail aria-hidden="true" className="size-4" />{!pending && result === "requested" && wait > 0 ? `Try again in ${wait}s` : "Send reset link"}</ButtonProgress>
    </button>
    <span role="status" className="sr-only">{pending ? "Requesting a reset link. Please wait." : ""}</span>
  </form>;
}
