"use client";

import {ReferralFields} from "./referral-fields";
import {clearReferralPrefill} from "@/lib/referral-prefill";
import { useRouter } from "next/navigation";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { defaultAvatar } from "@/lib/avatar-options";
import { UserPlus } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { register, registerAttempt } from "@/app/actions/auth";
import { accountButtonClass, accountControlClass } from "@/app/components/account-fields";
import { LegalAgreement } from "@/app/components/legal-agreement";
import { LegalFormError } from "@/app/components/legal-form-error";
import { StatusNotice } from "@/app/components/status-notice";
import type { SignupResult } from "@/lib/signup-retry";

const messages = {
  invalid: "Enter a valid email and a password of at least 6 characters.",
  terms: "Tick the box to agree to the Terms and Privacy Policy.",
  "policy-changed": "Refresh this page and review the updated policy before creating your account.",
  name: "Enter your full name.",
  "display-name":"Enter a display name of 1–80 characters.",
  avatar:"Choose an available avatar.",
  long: "Use a full name of 80 characters or fewer.",
  unavailable: "We couldn’t complete signup. Try again in a moment.",
  throttle: "Too many requests right now. Check your inbox and spam for an earlier confirmation before trying again in a few minutes.",
  delivery: "We couldn’t send the confirmation email. Check that your address is correct and try again later.",
} as const;

export function RegistrationForm({ next, configured, initial, revision, referralEnabled=false, initialReferral=null }: { next: string; configured: boolean; initial: SignupResult; revision: string; referralEnabled?:boolean; initialReferral?:string|null }) {
  const [result, setResult] = useState(initial);
  const [seconds, setSeconds] = useState(initial.kind === "cooldown" ? initial.seconds : 0);
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);
  const [pending, start] = useTransition();
  const submitting = useRef(false);
  const notice = useRef<HTMLDivElement>(null);
  const deadline = useRef(0);
  useEffect(() => {
    if (result.kind !== "cooldown") return;
    const end = deadline.current || Date.now() + result.seconds * 1000;
    deadline.current = end;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [result]);
  useEffect(() => {
    if (result.kind !== "idle" && configured) notice.current?.focus({ preventScroll: true });
  }, [result, configured]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || submitting.current || navigating || seconds > 0) return;
    submitting.current = true;
    const data = new FormData(event.currentTarget);
    start(async () => {
      try {
        const response = await registerAttempt(data);
        if (response.kind === "navigate") {
          clearReferralPrefill();
          setNavigating(true);
          router.replace(response.href);
          return;
        }
        const wait = response.kind === "cooldown" ? response.seconds : 0;
        deadline.current = wait ? Date.now() + wait * 1000 : 0;
        setSeconds(wait);
        setResult(response);
      } catch {
        setResult({ kind: "unavailable" });
      } finally {
        submitting.current = false;
      }
    });
  }

  return <form action={register} onSubmit={submit} className="flex flex-col gap-4">
    <input type="hidden" name="next" value={next} />
    <div tabIndex={-1} ref={notice} className={result.kind === "idle" ? "hidden" : undefined}>
      {result.kind === "cooldown" ? <StatusNotice tone="warning">
        Check your inbox and spam for an earlier confirmation. If there’s no email, wait for the retry button before trying again.
        {seconds === 0 && <span role="status" className="block">You can try again now.</span>}
      </StatusNotice> : result.kind !== "idle" && configured ? <LegalFormError>{messages[result.kind]}</LegalFormError> : null}
    </div>
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor="registration-account-name" className="font-medium">Private account name</label>
      <input id="registration-account-name" name="full_name" autoComplete="name" required maxLength={80} className={accountControlClass} aria-describedby="registration-account-help"/>
      <span id="registration-account-help" className="text-xs text-fg-secondary">Your account name is private.</span>
    </div>
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor="registration-collaboration-name" className="font-medium">Collaboration display name</label>
      <input id="registration-collaboration-name" name="collaboration_name" autoComplete="nickname" required maxLength={80} className={accountControlClass} aria-describedby="registration-display-help"/>
      <span id="registration-display-help" className="text-xs text-fg-secondary">Shown to your current project collaborators. Edit it in Profile. It does not publish your profile.</span>
    </div>
    <fieldset className="grid gap-2 min-w-0"><legend className="text-sm font-medium">Project avatar (optional)</legend>
      <p className="text-xs text-fg-secondary">Shown to project collaborators only. Change it in Profile.</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["","user","book","scroll","leaf","star","flame","sparkles","feather","shield"] as const).map(icon=><label key={icon} className="flex min-h-11 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-xl border border-border-control p-2 text-xs has-checked:border-md-primary has-checked:bg-md-secondary-container focus-within:outline-2 focus-within:outline-focus-ring">
          <input type="radio" name="collaboration_avatar" value={icon} defaultChecked={!icon} aria-label={icon||"No avatar"}/>
          {icon?<ProfileAvatar style={{...defaultAvatar,icon}} className="size-8"/>:null}{icon||"None"}</label>)}
      </div>
    </fieldset>
    <label className="flex flex-col gap-1 text-sm font-medium">
      Email
      <input name="email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={accountControlClass} />
    </label>
    <label className="flex flex-col gap-1 text-sm font-medium">
      Password
      <input name="password" type="password" autoComplete="new-password" required minLength={6} className={accountControlClass} />
    </label>
    {referralEnabled&&<ReferralFields initialReferral={initialReferral}/>}
    <LegalAgreement revision={revision} />
    <button type="submit" disabled={!configured || pending || navigating || seconds > 0} aria-busy={pending || navigating || undefined}
      className={`${accountButtonClass} disabled:cursor-not-allowed disabled:opacity-70`}>
      <UserPlus aria-hidden="true" className="size-4" />
      {pending || navigating ? "Creating account…" : seconds > 0 ? <>Try again in <span aria-hidden="true">{seconds}s</span><span className="sr-only">after the cooldown</span></> : "Create account"}
    </button>
  </form>;
}
