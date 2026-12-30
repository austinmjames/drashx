import {authReturnFromQuery} from "@/lib/auth-return-path";
import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";
import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { LegalFormError } from "@/app/components/legal-form-error";
import { Skeleton } from "@/app/components/skeleton";
import Link from "next/link";
import { Suspense } from "react";
import {SocialAuthOptions} from "@/app/components/social-auth-options";
import {availableSocialProviders} from "@/lib/social-auth-server";
import { LoginFields } from "./login-fields";
import { NotConfigured } from "@/app/components/not-configured";

import { supabaseEnv } from "@/lib/supabase/env";
import { currentRecoveryConfiguration } from "@/lib/password-recovery-server";

export const metadata: Metadata = { title: "Log in · DrashX", robots: { index: false, follow: false } };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className={pageFrame("narrow")} aria-busy="true"><Skeleton className="h-11 w-28" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-11 w-full" /></main>}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const notice = typeof params.notice === "string" ? params.notice : "";
  const next = authReturnFromQuery(params);
  const providers=await availableSocialProviders();

  return (
    <main className={pageFrame("narrow")}>
      <PageHeader title="Log in" />
      {!supabaseEnv().configured ? <NotConfigured /> : null}
      {notice === "confirm" ? (
        <p role="status" className="text-sm leading-6 text-fg-secondary">
          Check your email and confirm the account, then log in. Open invites for that address
          are accepted after you agree to the current Terms and Privacy Policy.
        </p>
      ) : null}
      {notice === "confirmed" ? (
        <p role="status" className="text-sm leading-6 text-fg-secondary">Email confirmed. Please log in to continue.</p>
      ) : null}
      {error === "confirm-failed" ? (
        <LegalFormError>We couldn’t sign you in automatically. If you confirmed your email, log in below. Otherwise, request a new confirmation email.</LegalFormError>
      ) : null}
      <SocialAuthOptions providers={providers} source="login" next={next} error={params.social}/>
      <LoginFields next={next} initialError={error === "credentials" ? "credentials" : null} recoveryAvailable={!!currentRecoveryConfiguration()} />
      {notice === "confirm" || error === "confirm-failed" ? (
        <Link href={`/register/check-email?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 w-fit max-w-full items-center rounded-lg px-1 text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">Didn’t receive a confirmation email?</Link>
      ) : null}
      <p className="text-sm">
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
          <UserPlus aria-hidden="true" className="size-4" /> Create an account
        </Link>
      </p>
    </main>
  );
}
