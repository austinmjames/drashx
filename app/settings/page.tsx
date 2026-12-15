import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, CircleHelp, Scale, Settings2, UserRound, type LucideIcon } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { ReaderOptionsFields } from "@/app/components/reader-options";
import { loadAccountShell } from "@/lib/account-shell";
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
          {account.signedIn
            ? "Reader options are saved on this account and in this browser."
            : "Reader options are saved in this browser. Sign in to keep them on your account."}
        </p>
      </header>
      <div className="space-y-3">
        <SettingsSection title="Profile" icon={UserRound}>
          {account.signedIn ? (
            <Link href="/account" className={settingsLink}>Edit profile</Link>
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
          <section aria-labelledby="reader-settings-title" className="mt-3">
            <h3 id="reader-settings-title" className="mb-4 font-display text-xl font-semibold">
              Reader options
            </h3>
            <ReaderOptionsFields />
          </section>
        </SettingsSection>
        <SettingsSection title="Need Help" icon={CircleHelp}>
          <p className="text-sm leading-relaxed">
            To jump to a verse, enter a reference such as Genesis 1:1 in the reader search. Select a Hebrew or Greek word to open word study.
          </p>
        </SettingsSection>
        <SettingsSection title="Legal" icon={Scale}>
          <p className="text-sm leading-relaxed">
            You can find the terms, privacy policy, acceptable use policy, and attributions in the site footer.
          </p>
        </SettingsSection>
      </div>
    </main>
  );
}

const settingsLink =
  "inline-flex min-h-11 items-center rounded-full border border-border-control px-4 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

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
    <details open={initiallyOpen} className="group rounded-3xl border border-border-control bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-full bg-surface-elevated px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="flex-1">{title}</span>
        <ChevronDown className="size-4 shrink-0 group-open:rotate-180" strokeWidth={1.5} aria-hidden />
      </summary>
      <div className="px-4 pt-3 pb-4">{children}</div>
    </details>
  );
}
