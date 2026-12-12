import Link from "next/link";
import { Suspense } from "react";
import { register } from "@/app/actions/auth";
import { NotConfigured } from "@/app/components/not-configured";
import { safeNextPath } from "@/lib/slug";
import { supabaseEnv } from "@/lib/supabase/env";

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-md px-6 py-16">Loading…</main>}>
      <RegisterForm searchParams={searchParams} />
    </Suspense>
  );
}

async function RegisterForm({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Register</h1>
      {!supabaseEnv().configured ? <NotConfigured /> : null}
      {error === "invalid" ? (
        <p className="text-sm text-red-700 dark:text-red-400">
          Use a real email and a password of at least 6 characters.
        </p>
      ) : null}
      {error && error !== "invalid" && error !== "not-configured" ? (
        <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
      ) : null}
      <form action={register} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Create account
        </button>
      </form>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        If email confirmation is on, you will get a message before you can log in. An invite
        addressed to this email is accepted when the account is confirmed.
      </p>
      <p className="text-sm">
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="underline">
          Already registered? Log in
        </Link>
      </p>
    </main>
  );
}
