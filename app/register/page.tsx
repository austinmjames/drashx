import Link from "next/link";
import { register } from "@/app/actions/auth";
import { LegalAgreement } from "@/app/components/legal-agreement";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import { safeNextPath } from "@/lib/slug";
import { supabaseEnv } from "@/lib/supabase/env";

export default async function RegisterPage({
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
      {error === "terms" ? (
        <LegalFormError>Tick the box to agree to the Terms and Privacy Policy.</LegalFormError>
      ) : null}
      {error && error !== "invalid" && error !== "not-configured" && error !== "terms" ? (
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
            className="min-h-11 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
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
            className="min-h-11 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <LegalAgreement />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-foreground px-4 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Create account
        </button>
      </form>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        If email confirmation is on, you will get a message before you can log in. An invite
        addressed to this email is accepted after you agree to the current Terms and Privacy
        Policy.
      </p>
      <p className="text-sm">
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="inline-flex min-h-11 items-center underline"
        >
          Already registered? Log in
        </Link>
      </p>
    </main>
  );
}
