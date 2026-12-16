import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { settingsAccountHref, type AccountSearchParams } from "@/lib/settings-account";

export const metadata: Metadata = {
  title: "Account · DrashX",
  robots: { index: false, follow: false },
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<AccountSearchParams> }) {
  redirect(settingsAccountHref(await searchParams));
}
