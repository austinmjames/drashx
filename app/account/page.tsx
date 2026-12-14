import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { saveProfile } from "@/app/actions/profile";
import {
  accountButtonClass,
  accountControlClass,
  accountSecondaryButtonClass,
  ProfileInitials,
  ReligionSelect,
} from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import { loadAccountShell } from "@/lib/account-shell";
import { profileFormMessage, profileInitials } from "@/lib/profile";
import { supabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Profile · DrashX",
  robots: { index: false, follow: false },
};

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const saved = params.saved === "1";
  const message = profileFormMessage(error);

  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Profile</h1>
        <NotConfigured />
      </main>
    );
  }

  const account = await loadAccountShell();
  if (!account.signedIn) redirect("/login?next=/account");

  const fullName = account.fullName;
  const religion = account.religion;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex items-center gap-3">
        <ProfileInitials initials={profileInitials(fullName, account.email)} />
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Profile</h1>
      </header>
      {!account.prefsReady ? (
        <LegalFormError>Your profile is not available yet.</LegalFormError>
      ) : null}
      {saved ? (
        <p className="flex items-center gap-2 text-sm" role="status">
          <CheckCircle2 className="size-4 text-status-confirm" strokeWidth={1.5} aria-hidden />
          Profile saved.
        </p>
      ) : null}
      {message ? <LegalFormError>{message}</LegalFormError> : null}
      {error === "not-configured" ? <NotConfigured /> : null}
      <form action={saveProfile} className="flex flex-col gap-4">
        <input type="hidden" name="return" value="account" />
        <label className="flex flex-col gap-1 text-sm font-medium" htmlFor="profile-name">
          Display name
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
        <ReligionSelect id="profile-religion" defaultValue={religion} />
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Email</span>
          <p className="text-base leading-[1.65]">{account.email}</p>
          <p className="text-[13px] leading-[1.5] text-fg-secondary">This is the sign-in email.</p>
        </div>
        <button type="submit" className={accountButtonClass}>
          Save profile
        </button>
      </form>
      <div className="flex flex-col gap-2">
        <Link href="/settings" className={accountSecondaryButtonClass}>
          Reader settings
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
