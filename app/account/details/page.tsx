import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { saveProfile, skipProfileDetails } from "@/app/actions/profile";
import {
  accountButtonClass,
  accountControlClass,
  accountSecondaryButtonClass,
  ReligionSelect,
} from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import { loadAccountShell } from "@/lib/account-shell";
import { needsDetailsPrompt, pathAfterProfilePrompt, profileFormMessage } from "@/lib/profile";
import { supabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Your account · DrashX",
  robots: { index: false, follow: false },
};

export default async function AccountDetailsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = pathAfterProfilePrompt(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? params.error : "";
  const message = profileFormMessage(error);

  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Your account</h1>
        <NotConfigured />
      </main>
    );
  }

  const account = await loadAccountShell();
  if (!account.signedIn) {
    redirect(`/login?next=${encodeURIComponent(`/account/details?next=${encodeURIComponent(next)}`)}`);
  }
  if (
    account.prefsReady &&
    !needsDetailsPrompt({
      fullName: account.fullName,
      religion: account.religion,
      detailsPromptedAt: account.detailsPromptedAt,
    })
  ) {
    redirect(next);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Your account</h1>
        <p className="text-base leading-[1.65]">
          Add a display name if this account does not have one. Religion is optional and private. It
          is used only to choose your starting library. Leave it blank for the Tanakh. You can skip
          and set these later on your profile.
        </p>
      </header>
      {!account.prefsReady ? <LegalFormError>Your profile is not available yet.</LegalFormError> : null}
      {message ? <LegalFormError>{message}</LegalFormError> : null}
      {error === "not-configured" ? <NotConfigured /> : null}
      <p className="text-sm text-fg-secondary">{account.email}</p>
      <form action={saveProfile} className="flex flex-col gap-4">
        <input type="hidden" name="return" value="details" />
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm font-medium" htmlFor="details-name">
          Display name
          <input
            id="details-name"
            name="full_name"
            type="text"
            required
            autoComplete="name"
            maxLength={80}
            defaultValue={account.fullName ?? ""}
            className={accountControlClass}
          />
        </label>
        <ReligionSelect id="details-religion" defaultValue={account.religion} />
        <button type="submit" className={accountButtonClass}>
          Save profile
        </button>
      </form>
      <form action={skipProfileDetails}>
        <input type="hidden" name="next" value={next} />
        <button type="submit" className={`${accountSecondaryButtonClass} w-full`}>
          Skip for now
        </button>
      </form>
    </main>
  );
}
