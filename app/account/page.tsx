import { RedirectSuccessToast } from "@/app/components/action-toast";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { changeAccountPassword } from "@/app/actions/account";
import { saveProfile } from "@/app/actions/profile";
import {
  accountButtonClass,
  accountControlClass,
  accountSecondaryButtonClass,
  ProfileInitials,
} from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import { loadAccountShell } from "@/lib/account-shell";
import { profileFormMessage, profileInitials } from "@/lib/profile";
import { supabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Account · DrashX",
  robots: { index: false, follow: false },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const saved = params.saved === "1";
  const message = profileFormMessage(error);
  const password = typeof params.password === "string" ? params.password : "";
  const passwordErrors: Record<string,string> = {
    invalid: "Enter your current password and a new password between 8 and 72 characters.",
    mismatch: "The new passwords don’t match.",
    same: "Choose a new password different from your current one.",
    verify: "Your current password could not be verified. Check it and try again.",
    update: "Your password could not be changed. Try a different password.",
  };

  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Account</h1>
        <NotConfigured />
      </main>
    );
  }

  const account = await loadAccountShell();
  if (!account.signedIn) redirect("/login?next=/account");

  const fullName = account.fullName;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex items-center gap-3">
        <ProfileInitials initials={profileInitials(fullName, account.email)} />
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Account</h1>
      </header>
      {!account.prefsReady ? (
        <LegalFormError>Your account information is not available yet.</LegalFormError>
      ) : null}
      {saved ? (
        <RedirectSuccessToast message="Full name saved." parameter="saved" />
      ) : null}
      {message ? <LegalFormError>{message}</LegalFormError> : null}
      {error === "not-configured" ? <NotConfigured /> : null}
      <form action={saveProfile} className="flex flex-col gap-4">
        <input type="hidden" name="return" value="account" />
        <label className="flex flex-col gap-1 text-sm font-medium" htmlFor="profile-name">
          Full name
          <input
            id="profile-name"
            name="full_name"
            type="text"
            required
            autoComplete="name"
            maxLength={80}
            defaultValue={fullName ?? ""}
            className={accountControlClass}
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Sign-in email</span>
          <p className="text-base leading-[1.65]">{account.email}</p>
          <p className="text-[13px] leading-[1.5] text-fg-secondary">Private to your account.</p>
        </div>
        <button type="submit" className={accountButtonClass}>
          Save full name
        </button>
      </form>
      <section id="password" className="grid scroll-mt-24 gap-4 rounded-2xl bg-md-surface-container p-4 sm:p-5" aria-labelledby="password-heading">
        <h2 id="password-heading" className="font-semibold">Change password</h2>
        {password === "saved" && <RedirectSuccessToast message="Password changed." parameter="password" />}
        {passwordErrors[password] && <LegalFormError>{passwordErrors[password]}</LegalFormError>}
        <form action={changeAccountPassword} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">Current password
            <input required type="password" name="current_password" autoComplete="current-password" maxLength={1024} className={accountControlClass} />
          </label>
          <label className="grid gap-1 text-sm font-medium">New password
            <input required type="password" name="new_password" autoComplete="new-password" minLength={8} maxLength={72} className={accountControlClass} />
          </label>
          <label className="grid gap-1 text-sm font-medium">Confirm new password
            <input required type="password" name="confirm_password" autoComplete="new-password" minLength={8} maxLength={72} className={accountControlClass} />
          </label>
          <button type="submit" className={`${accountButtonClass} w-fit`}>Change password</button>
        </form>
      </section>
      <div className="flex flex-col gap-2">
        <Link href="/settings" className={accountSecondaryButtonClass}>
          Settings
        </Link>
        <form action="/auth/sign-out" method="post">
          <button type="submit" className={`${accountSecondaryButtonClass} w-full`}>
            Log out
          </button>
        </form>
      </div>
    </main>
  );
}
