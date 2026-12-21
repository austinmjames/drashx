import { Save, KeyRound } from "lucide-react";
import { RedirectErrorToast, RedirectSuccessToast } from "@/app/components/action-toast";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { changeAccountPassword } from "@/app/actions/account";
import { saveProfile } from "@/app/actions/profile";
import {
  accountButtonClass,
  accountControlClass,
  ProfileInitials,
} from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import type { AccountShell } from "@/lib/account-shell";
import { profileInitials } from "@/lib/profile";
import { accountResult, type AccountSearchParams } from "@/lib/settings-account";

export function AccountSettings({ account, params }: { account: AccountShell; params: AccountSearchParams }) {
  const { error = "", saved, accountSaveFailed } = accountResult(params);
  const nameErrors: Record<string, string> = {
    name: "Enter your full name.",
    long: "Use a full name of 80 characters or fewer.",
    save: "The full name could not be saved. Try again.",
  };

  const fullName = account.fullName;
  const saveError = nameErrors[error] ||
    (error === "not-configured" ? "Account settings are not available yet." : "");

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <header className="flex items-center gap-3">
        <ProfileInitials initials={profileInitials(fullName, account.email)} />
        <p className="text-sm leading-relaxed text-fg-secondary">Your private account information. This is separate from your public profile.</p>
      </header>
      {!account.prefsReady ? (
        <LegalFormError>Your account information is not available yet.</LegalFormError>
      ) : null}
      {saved ? (
        <RedirectSuccessToast message="Full name saved." parameter="saved" />
      ) : null}
      {accountSaveFailed && saveError ? <RedirectErrorToast message={saveError} parameter="accountSaveFailed" /> : null}
      {nameErrors[error] && <LegalFormError>{nameErrors[error]}</LegalFormError>}
      {error === "not-configured" ? <NotConfigured /> : null}
      <form action={saveProfile} className="grid max-w-lg min-w-0 gap-3">
        <input type="hidden" name="return" value="settings-account" />
        <label className="flex flex-col gap-1 text-sm font-medium" htmlFor="account-full-name">
          Full name
          <input
            key={fullName ?? ""}
            id="account-full-name"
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
          <p className="wrap-anywhere text-base leading-[1.65]">{account.email}</p>
          <p className="text-[13px] leading-[1.5] text-fg-secondary">Private to your account.</p>
        </div>
        <PendingSubmitButton pendingLabel="Saving name…" className={`${accountButtonClass} w-fit`}>
          <Save aria-hidden="true" className="size-4"/> Save full name
        </PendingSubmitButton>
      </form>
    </div>
  );
}

export function SecuritySettings({params}:{params:AccountSearchParams}){
  const {password="",accountSaveFailed}=accountResult(params);
  const passwordErrors: Record<string,string> = {
    invalid: "Enter your current password and a new password between 8 and 72 characters.",
    mismatch: "The new passwords don’t match.",
    same: "Choose a new password different from your current one.",
    verify: "Your current password could not be verified. Check it and try again.",
    update: "Your password could not be changed. Try a different password.",
  };

  return (
    <section id="password" className="grid max-w-lg scroll-mt-24 gap-3" aria-labelledby="password-heading">
      <p id="password-heading" className="flex items-center gap-2 text-sm text-fg-secondary"><KeyRound aria-hidden="true" className="size-4 shrink-0"/> Verify your current password to change it.</p>
      {password==="saved"&&<RedirectSuccessToast message="Password changed." parameter="password" value="saved"/>}
      {accountSaveFailed&&passwordErrors[password]&&<RedirectErrorToast message={passwordErrors[password]} parameter="accountSaveFailed"/>}
      {passwordErrors[password]&&<LegalFormError>{passwordErrors[password]}</LegalFormError>}
      <form action={changeAccountPassword} className="grid gap-3">
        <label className="grid gap-1 text-sm font-medium">Current password
          <input required type="password" name="current_password" autoComplete="current-password" maxLength={1024} className={accountControlClass}/>
        </label>
        <label className="grid gap-1 text-sm font-medium">New password
          <input required type="password" name="new_password" autoComplete="new-password" minLength={8} maxLength={72} className={accountControlClass}/>
        </label>
        <label className="grid gap-1 text-sm font-medium">Confirm new password
          <input required type="password" name="confirm_password" autoComplete="new-password" minLength={8} maxLength={72} className={accountControlClass}/>
        </label>
        <PendingSubmitButton pendingLabel="Changing password…" className={`${accountButtonClass} w-fit scroll-mb-24`}><KeyRound aria-hidden="true" className="size-4"/> Change password</PendingSubmitButton>
      </form>
    </section>
  );
}
