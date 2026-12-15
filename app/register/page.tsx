import { LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { register } from "@/app/actions/auth";
import { accountButtonClass, accountControlClass, ReligionSelect } from "@/app/components/account-fields";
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
  const message =
    error === "invalid"
      ? "Use a real email and a password of at least 6 characters."
      : error === "name"
        ? "Enter your full name."
        : error === "long"
          ? "Use a full name of 80 characters or fewer."
          : error === "religion"
            ? "Choose a religion from the list, or leave it blank."
            : error && error !== "not-configured" && error !== "terms"
              ? error
              : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Register</h1>
      {!supabaseEnv().configured ? <NotConfigured /> : null}
      {error === "terms" ? (
        <LegalFormError>Tick the box to agree to the Terms and Privacy Policy.</LegalFormError>
      ) : null}
      {message ? <LegalFormError>{message}</LegalFormError> : null}
      <form action={register} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Full name
          <input
            name="full_name"
            type="text"
            required
            autoComplete="name"
            maxLength={80}
            className={accountControlClass}
          />
        </label>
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
            minLength={6}
            autoComplete="new-password"
            className={accountControlClass}
          />
        </label>
        <ReligionSelect id="register-religion" />
        <LegalAgreement />
        <button type="submit" className={accountButtonClass}>
          <UserPlus aria-hidden="true" className="size-4" /> Create account
        </button>
      </form>
      <p className="text-sm leading-6 text-fg-secondary">
        If email confirmation is on, you will get a message before you can log in. An invite
        addressed to this email is accepted after you agree to the current Terms and Privacy
        Policy.
      </p>
      <p className="text-sm">
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4"
        >
          <LogIn aria-hidden="true" className="size-4" /> Already registered? Log in
        </Link>
      </p>
    </main>
  );
}
