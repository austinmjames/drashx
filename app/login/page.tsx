import Link from "next/link";
import { Suspense } from "react";
import { login } from "@/app/actions/auth";
import { NotConfigured } from "@/app/components/not-configured";
import { safeNextPath } from "@/lib/slug";
import { supabaseEnv } from "@/lib/supabase/env";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-md px-6 py-16">Loading…</main>}>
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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Log in</h1>
      {!supabaseEnv().configured ? <NotConfigured /> : null}
      {notice === "confirm" ? (
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Check your email and confirm the account, then log in. Open invites for that address
          are accepted after you agree to the current Terms and Privacy Policy.
        </p>
      ) : null}
      {error === "credentials" ? (
        <p className="text-sm text-red-700 dark:text-red-400">
          That email and password did not match.
        </p>
      ) : null}
      {error === "confirm-failed" ? (
        <p className="text-sm text-red-700 dark:text-red-400">
          That confirmation link did not work. Log in if you already confirmed, or register again.
        </p>
      ) : null}
      <form action={login} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="min-h-11 rounded border border-zinc-300 px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="min-h-11 rounded border border-zinc-300 px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <button
          type="submit"
          className="min-h-11 rounded bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Log in
        </button>
      </form>
      <p className="text-sm">
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center underline">
          Create an account
        </Link>
      </p>
    </main>
  );
}
