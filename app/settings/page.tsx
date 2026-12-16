import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, CircleHelp, Scale, Settings2, type LucideIcon } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { loadAccountShell } from "@/lib/account-shell";
import { accountResult, settingsAccountLoginHref, type AccountSearchParams } from "@/lib/settings-account";
import { ProfileMenu } from "@/app/components/profile-menu";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { AccountSettings } from "./account-settings";
import { LegalSettings } from "./legal-settings";
import SettingsLoading from "./loading";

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

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Settings</h1>
          {account.signedIn && <div className="md:hidden"><ProfileMenu fullName={account.fullName} email={account.email} /></div>}
        </div>
        <p className="text-base leading-[1.65]">
          Manage your account, or find help and legal information.
        </p>
      </header>
      <div className="space-y-3">
        <SettingsSection id="account" title="Account" icon={Settings2} initiallyOpen={accountOpen}>
          {account.signedIn ? <AccountSettings account={account} params={params} /> : (
            <div className="grid gap-3">
              {!supabaseEnv().configured && accountOpen ? <NotConfigured /> : null}
              <Link href={settingsAccountLoginHref()} className={`${settingsLink} w-fit`}>Log in</Link>
            </div>
          )}
        </SettingsSection>
        <SettingsSection title="Need Help" icon={CircleHelp}>
          <div className="flex flex-wrap gap-2">
            <Link href="/help/user-guide" className={settingsLink}>User Guide</Link>
            <Link href="/help/keyboard-shortcuts" className={settingsLink}>Keyboard shortcuts</Link>
          </div>
        </SettingsSection>
        <SettingsSection title="Legal" icon={Scale}>
          <LegalSettings />
        </SettingsSection>
      </div>
    </main>
  );
}

const settingsLink =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

function SettingsSection({
  id,
  title,
  icon: Icon,
  initiallyOpen = false,
  children,
}: {
  id?: string;
  title: string;
  icon: LucideIcon;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details id={id} open={initiallyOpen} className="group scroll-mt-24 rounded-2xl bg-md-surface-container">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl bg-md-surface-container hover:bg-md-surface-high px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="flex-1">{title}</span>
        <ChevronDown className="size-4 shrink-0 group-open:rotate-180" strokeWidth={1.5} aria-hidden />
      </summary>
      <div className="px-4 pt-3 pb-4">{children}</div>
    </details>
  );
}
