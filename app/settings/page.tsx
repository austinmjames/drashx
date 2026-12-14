import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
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
      <section aria-labelledby="reader-settings-title">
        <h2 id="reader-settings-title" className="mb-4 font-display text-[20px] leading-[1.35] font-semibold">
          Reader options
        </h2>
        <ReaderOptionsFields />
      </section>
      {account.signedIn ? (
        <Link
          href="/account"
          className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          Profile
        </Link>
      ) : (
        <Link
          href="/login?next=/settings"
          className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          Log in
        </Link>
      )}
    </main>
  );
}
