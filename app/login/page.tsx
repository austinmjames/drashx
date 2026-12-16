import type { Metadata } from "next";
import { LogIn, UserPlus } from "lucide-react";
import { accountButtonClass, accountControlClass } from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { Skeleton } from "@/app/components/skeleton";
import Link from "next/link";
import { Suspense } from "react";
import { login } from "@/app/actions/auth";
import { NotConfigured } from "@/app/components/not-configured";
import { safeNextPath } from "@/lib/slug";
import { supabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Log in · DrashX", robots: { index: false, follow: false } };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16" aria-busy="true"><Skeleton className="h-9 w-28" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-11 w-full" /></main>}>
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
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Log in</h1>
      {!supabaseEnv().configured ? <NotConfigured /> : null}
      {notice === "confirm" ? (
        <p className="text-sm leading-6 text-fg-secondary">
          Check your email and confirm the account, then log in. Open invites for that address
          are accepted after you agree to the current Terms and Privacy Policy.
        </p>
      ) : null}
      {error === "credentials" ? (
        <LegalFormError>That email and password did not match.</LegalFormError>
      ) : null}
      {error === "confirm-failed" ? (
        <LegalFormError>That confirmation link did not work. Log in if you already confirmed, or register again.</LegalFormError>
      ) : null}
      <form action={login} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className={accountControlClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Password
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={accountControlClass}
          />
        </label>
        <button type="submit" className={accountButtonClass}>
          <LogIn aria-hidden="true" className="size-4" /> Log in
        </button>
      </form>
      <p className="text-sm">
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4">
          <UserPlus aria-hidden="true" className="size-4" /> Create an account
        </Link>
      </p>
    </main>
  );
}
