"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { accountControlClass, authenticationButtonClass } from "@/app/components/account-fields";
import { StatusLine } from "@/app/components/status-line";
import { StatusNotice } from "@/app/components/status-notice";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { applyPasswordReset } from "../actions";
import { recoveryTokenFromFragment, type RecoveryResetResult } from "@/lib/password-recovery";

export function RecoveryResetForm() {
  const captured = useRef<string | null | undefined>(undefined);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [result, submit, pending] = useActionState<RecoveryResetResult, FormData>(applyPasswordReset, "idle");
  useEffect(() => {
    let active = true;
    if (captured.current === undefined) {
      captured.current = recoveryTokenFromFragment(window.location.hash);
      // Fragments are never sent to the server or a referrer. Remove from the
      // browser address bar/history before the person supplies a password.
      if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    queueMicrotask(() => { if (active) { setToken(captured.current ?? null); setReady(true); } });
    return () => { active = false; };
  }, []);
  const changed = result === "changed" || result === "changed-signout-incomplete";
  const problem = result === "invalid-password" ? "Enter a password of at least 6 characters." : result === "password-mismatch" ? "The passwords don’t match. Try again." : "";
  const unavailable = result === "invalid-link" || result === "reset-failed" || (ready && !token);
  if (changed) return <>
    <StatusNotice tone="success">Your password was changed. Log in with your new password.</StatusNotice>
    {result === "changed-signout-incomplete" && <StatusNotice tone="warning">Some sessions may still be active. Contact support if you need help securing your account.</StatusNotice>}
    <Link href="/login" className={authenticationButtonClass}>Log in</Link>
  </>;
  if (!ready) return <p role="status" className="text-sm text-fg-secondary">Opening reset link…</p>;
  if (unavailable) return <>
    <StatusNotice tone="error">{result === "reset-failed" ? "The password could not be changed. Request a new reset link and try again." : "This reset link is missing, expired or already used."}</StatusNotice>
    <Link href="/auth/recovery" className={authenticationButtonClass}>Request a new reset link</Link>
    <Link href="/login" className="inline-flex min-h-11 w-fit items-center rounded-lg px-1 text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Back to log in</Link>
  </>;

  return <form action={submit} className="flex w-full flex-col gap-4" onSubmit={event => { if (pending) event.preventDefault(); }}>
    <input type="hidden" name="token_hash" value={token ?? ""} />
    <p className="text-sm leading-6 text-fg-secondary">Choose a password of at least 6 characters.</p>
    <label className="flex flex-col gap-1 text-sm font-medium">New password
      <input name="password" type="password" aria-invalid={result === "invalid-password" || undefined} aria-describedby={problem ? "reset-problem" : undefined} autoComplete="new-password" minLength={6} maxLength={1024} required readOnly={pending} className={accountControlClass} />
    </label>
    <label className="flex flex-col gap-1 text-sm font-medium">Confirm password
      <input name="confirmation" type="password" aria-invalid={Boolean(problem) || undefined} aria-describedby={problem ? "reset-problem" : undefined} autoComplete="new-password" minLength={6} maxLength={1024} required readOnly={pending} className={accountControlClass} />
    </label>
    {problem && <StatusLine error id="reset-problem">{problem}</StatusLine>}
    <button type="submit" className={authenticationButtonClass} disabled={pending} aria-busy={pending || undefined}>
      <ButtonProgress pending={pending}><KeyRound aria-hidden="true" className="size-4" />Change password</ButtonProgress>
    </button>
    <span role="status" className="sr-only">{pending ? "Changing your password. Please wait." : ""}</span>
  </form>;
}
