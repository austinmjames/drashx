"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import {clearReferralPrefill} from "@/lib/referral-prefill";
import { LogIn } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { login, type LoginError } from "@/app/actions/auth";
import { authenticationButtonClass, accountControlClass } from "@/app/components/account-fields";
import { ResendConfirmationForm } from "../register/check-email/resend-confirmation-form";
import { LegalFormError } from "@/app/components/legal-form-error";

export function LoginFields({ next, initialError, recoveryAvailable = false }: { next: string; initialError: LoginError; recoveryAvailable?: boolean }) {
  const [error, submit, pending] = useActionState(login, initialError);
  const [email, setEmail] = useState("");

  return (
    <>
    {!pending && error === "unconfirmed" && (
      <div className="grid w-full gap-2">
        <p role="status" className="text-sm leading-6">Please confirm your email first. Open the link from DrashX, then log in.</p>
        <ResendConfirmationForm next={next} initialEmail={email} />
      </div>
    )}
    <form action={submit} className="flex flex-col gap-4"
      onSubmit={event => {
        if (pending) { event.preventDefault(); return; }
        clearReferralPrefill();
        // Capture autofill too; React resets uncontrolled inputs after the action.
        setEmail(String(new FormData(event.currentTarget).get("email") ?? ""));
      }}>
      {!pending && error && error !== "unconfirmed" && (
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
      {recoveryAvailable && <Link href={`/auth/recovery?next=${encodeURIComponent(next)}`} className="-mt-2 inline-flex min-h-11 w-fit items-center self-end rounded-lg px-1 text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">Forgot password?</Link>}
      <button type="submit" className={`${authenticationButtonClass} disabled:cursor-wait`} disabled={pending} aria-busy={pending || undefined}>
        <ButtonProgress pending={pending}><LogIn aria-hidden="true" className="size-4" />Log in</ButtonProgress>
      </button>
      <span role="status" className="sr-only">{pending ? "Logging in. Please wait." : ""}</span>
    </form>
    </>
  );
}
