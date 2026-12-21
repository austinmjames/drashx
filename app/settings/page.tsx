import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadAccountShell } from "@/lib/account-shell";
import { accountResult, settingsAccountLoginHref, type AccountSearchParams } from "@/lib/settings-account";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { AccountSettings, SecuritySettings } from "./account-settings";
import { LegalSettings } from "./legal-settings";
import SettingsLoading from "./loading";
import { SettingsSegments, type SettingsSectionId } from "./settings-segments";

export const metadata: Metadata = {
  title: "Settings · DrashX",
  robots: { index: false, follow: false },
};

export default function SettingsPage({ searchParams }: { searchParams: Promise<AccountSearchParams> }) {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsBody({ searchParams }: { searchParams: Promise<AccountSearchParams> }) {
  const [account, params] = await Promise.all([loadAccountShell(), searchParams]);
  const result = accountResult(params);
  const accountOpen = params.section === "account" || Boolean(result.error || result.saved || result.password);
  const initial: SettingsSectionId = result.password || params.section === "security" ? "security" : accountOpen ? "account" : params.section === "help" || params.section === "legal" ? params.section : "account";

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10">
      <header><h1 className="font-display text-xl font-semibold sm:text-2xl">Settings</h1></header>
      <SettingsSegments initial={initial} signedIn={account.signedIn}
        account={account.signedIn ? <AccountSettings account={account} params={params} /> : (
          <div className="grid gap-3">
            {!supabaseEnv().configured ? <NotConfigured /> : null}
            <Link href={settingsAccountLoginHref()} className={`${settingsLink} w-fit`}>Log in</Link>
          </div>
        )}
        security={account.signedIn?<SecuritySettings params={params}/>:<Link href={settingsAccountLoginHref()} className={settingsLink}>Log in to change your password</Link>}
        help={<div className="flex flex-wrap gap-2"><Link href="/help/user-guide" className={settingsLink}>User Guide</Link><Link href="/help/keyboard-shortcuts" className={settingsLink}>Keyboard shortcuts</Link></div>}
        legal={<LegalSettings />}
      />
    </main>
  );
}

const settingsLink = "inline-flex min-h-11 items-center gap-2 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
