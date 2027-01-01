import { ReaderPrefsAccountSync } from "@/app/components/reader-prefs-account-sync";
import { TextRankingAccount } from "@/app/components/text-ranking";
import { loadAccountShell } from "@/lib/account-shell";

/** Loads the signed-in reader settings without blocking the first paint of the page. */
export async function AccountPrefsSync() {
  const account = await loadAccountShell();
  if (!account.prefsReady) return null;
  return <><ReaderPrefsAccountSync remote={account.readerPrefs} /><TextRankingAccount /></>;
}
