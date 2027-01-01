import { ReaderPrefsAccountSync } from "@/app/components/reader-prefs-account-sync";
import { TextRankingAccount } from "@/app/components/text-ranking";
import { loadAccountShell } from "@/lib/account-shell";
import { currentUser } from "@/lib/supabase/server";

/** Loads the signed-in reader settings without blocking the first paint of the page. */
export async function AccountPrefsSync() {
  const account = await loadAccountShell();
  const user = account.signedIn ? (await currentUser()).user : null;
  return <>{account.prefsReady && <ReaderPrefsAccountSync remote={account.readerPrefs} />}<TextRankingAccount account={user?.id ?? null} /></>;
}
