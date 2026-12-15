import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, CircleHelp, Scale, Settings2, UserRound, type LucideIcon } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { loadAccountShell } from "@/lib/account-shell";
import { LegalSettings } from "./legal-settings";
import SettingsLoading from "./loading";

export const metadata: Metadata = {
  title: "Settings · DrashX",
  robots: { index: false, follow: false },
};

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsBody />
    </Suspense>
  );
}

async function SettingsBody() {
  const account = await loadAccountShell();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold">Settings</h1>
        <p className="text-base leading-[1.65]">
          Manage your profile and account, or find help and legal information.
        </p>
      </header>
      <div className="space-y-3">
        <SettingsSection title="Profile" icon={UserRound}>
          {account.signedIn ? (
            <p className="text-sm leading-relaxed">Your public profile is separate from your private sign-in details.</p>
          ) : (
            <p className="text-sm leading-relaxed">Sign in to create or edit your profile.</p>
          )}
        </SettingsSection>
        <SettingsSection title="Account" icon={Settings2} initiallyOpen>
          {!account.signedIn ? (
            <Link href="/login?next=/settings" className={settingsLink}>Log in</Link>
          ) : (
            <Link href="/account" className={settingsLink}>Manage account</Link>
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
  title,
  icon: Icon,
  initiallyOpen = false,
  children,
}: {
  title: string;
  icon: LucideIcon;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={initiallyOpen} className="group rounded-2xl bg-md-surface-container">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl bg-md-surface-container hover:bg-md-surface-high px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="flex-1">{title}</span>
        <ChevronDown className="size-4 shrink-0 group-open:rotate-180" strokeWidth={1.5} aria-hidden />
      </summary>
      <div className="px-4 pt-3 pb-4">{children}</div>
    </details>
  );
}
