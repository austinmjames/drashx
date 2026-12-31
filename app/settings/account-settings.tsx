import { KeyRound } from "lucide-react";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { RedirectError } from "@/app/components/redirect-error";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { changeAccountPassword } from "@/app/actions/account";
import { accountNameEditor, savePrivateAccountName } from "@/app/actions/account-name";
import { InlineAccountName } from "./inline-account-name";
import {
  accountButtonClass,
  accountControlClass,
} from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import type { AccountShell } from "@/lib/account-shell";
import { accountResult, type AccountSearchParams } from "@/lib/settings-account";

export async function AccountSettings({ account, params }: { account: AccountShell; params: AccountSearchParams }) {
  const { error = "", saved } = accountResult(params);
  const nameErrors: Record<string, string> = {
    name: "Enter your full name.",
    long: "Use a full name of 80 characters or fewer.",
    save: "The full name could not be saved. Try again.",
  };

  const editor=await accountNameEditor();
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {!account.prefsReady ? (
        <LegalFormError>Your account information is not available yet.</LegalFormError>
      ) : null}
      {saved ? (
        <RedirectSuccessToast message="Full name saved." parameter="saved" />
      ) : null}
      {nameErrors[error] && <RedirectError parameter="accountSaveFailed"><LegalFormError>{nameErrors[error]}</LegalFormError></RedirectError>}
      {error === "not-configured" ? <NotConfigured /> : null}
      <div className="grid max-w-lg min-w-0 gap-3">
        {/* Only for accounts that gave one before there was one Name (#221); no other page shows it. */}
        {editor?.snapshot.name&&<InlineAccountName key={editor.id} initial={editor.snapshot} save={savePrivateAccountName.bind(null,editor.id)}/>}
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Sign-in email</span>
          <p className="wrap-anywhere text-base leading-[1.65]">{account.email}</p>
        </div>
      </div>
    </div>
  );
}

export function SecuritySettings({params}:{params:AccountSearchParams}){
  const {password=""}=accountResult(params);
  const passwordErrors: Record<string,string> = {
    invalid: "Enter your current password and a new password between 8 and 72 characters.",
    mismatch: "The new passwords don’t match.",
    same: "Choose a new password different from your current one.",
    verify: "Your current password could not be verified. Check it and try again.",
    update: "Your password could not be changed. Try a different password.",
  };

  const currentInvalid=password==="verify"||password==="invalid";
  const newInvalid=password==="invalid"||password==="mismatch"||password==="same";
  const errorId="account-password-error";
  return (
    <section id="password" className="grid max-w-lg scroll-mt-24 gap-3" aria-labelledby="password-heading">
      <h2 id="password-heading" className="font-semibold">Password</h2>
      {password==="saved"&&<RedirectSuccessToast message="Password changed." parameter="password" value="saved"/>}
      {passwordErrors[password]&&<RedirectError id={errorId} parameter="accountSaveFailed"><LegalFormError>{passwordErrors[password]}</LegalFormError></RedirectError>}
      <form action={changeAccountPassword} className="grid gap-3">
        <label className="grid gap-1 text-sm font-medium">Current password
          <input required type="password" name="current_password" aria-invalid={currentInvalid||undefined} aria-describedby={currentInvalid?errorId:undefined} autoComplete="current-password" maxLength={1024} className={accountControlClass}/>
        </label>
        <label className="grid gap-1 text-sm font-medium">New password
          <input required type="password" name="new_password" aria-invalid={newInvalid||undefined} aria-describedby={newInvalid?errorId:undefined} autoComplete="new-password" minLength={8} maxLength={72} className={accountControlClass}/>
        </label>
        <label className="grid gap-1 text-sm font-medium">Confirm new password
          <input required type="password" name="confirm_password" aria-invalid={newInvalid||undefined} aria-describedby={newInvalid?errorId:undefined} autoComplete="new-password" minLength={8} maxLength={72} className={accountControlClass}/>
        </label>
        <PendingSubmitButton pendingLabel="Changing password…" className={`${accountButtonClass} w-fit scroll-mb-24`}><KeyRound aria-hidden="true" className="size-4"/> Change password</PendingSubmitButton>
      </form>
    </section>
  );
}
