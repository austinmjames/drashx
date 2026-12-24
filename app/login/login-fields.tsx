"use client";

import {clearReferralPrefill} from "@/lib/referral-prefill";
import { LoaderCircle, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { login, type LoginError } from "@/app/actions/auth";
import { authenticationButtonClass, accountControlClass } from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";

export function LoginFields({ next, initialError }: { next: string; initialError: LoginError }) {
  const [error, submit, pending] = useActionState(login, initialError);
  const [email, setEmail] = useState("");

  return (
    <form action={submit} className="flex flex-col gap-4"
      onSubmit={event => {
        if (pending) { event.preventDefault(); return; }
        clearReferralPrefill();
        // Capture autofill too; React resets uncontrolled inputs after the action.
        setEmail(String(new FormData(event.currentTarget).get("email") ?? ""));
      }}>
      {!pending && error && (
        <LegalFormError>{error === "credentials"
          ? "That email and password did not match."
          : "Logging in is unavailable right now. Try again later."}</LegalFormError>
      )}
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input name="email" type="email" required autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={error === "credentials" || undefined} readOnly={pending}
          value={email} onChange={event => setEmail(event.target.value)} className={accountControlClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Password
        <input name="password" type="password" required autoComplete="current-password" aria-invalid={error === "credentials" || undefined}
          readOnly={pending} className={accountControlClass} />
      </label>
      <button type="submit" className={`${authenticationButtonClass} disabled:cursor-wait disabled:opacity-70`} disabled={pending}>
        {pending
          ? <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
          : <LogIn aria-hidden="true" className="size-4" />}
        {pending ? "Logging in…" : "Log in"}
      </button>
      <span role="status" className="sr-only">{pending ? "Logging in. Please wait." : ""}</span>
    </form>
  );
}
