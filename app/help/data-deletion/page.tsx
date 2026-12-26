import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import { pageTitleClass } from "@/app/components/page-header";
import type {Metadata} from "next";
import Link from "next/link";
import {PUBLIC_SUPPORT_EMAIL,PUBLIC_SUPPORT_MAILTO} from "@/lib/public-support";
import {accountSecondaryButtonClass} from "@/app/components/account-fields";
export const metadata: Metadata = noindexPublicMetadata("Request account and data deletion · DrashX", "Learn how to request deletion of your DrashX account and data.", "/help/data-deletion", true);
export default function DataDeletionHelp(){
 return <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6">
  <h1 className={pageTitleClass}>Request account and data deletion</h1>
  <p className="leading-relaxed">To request deletion of your DrashX account and personal data, email <a className="text-md-primary underline underline-offset-4" href={PUBLIC_SUPPORT_MAILTO}>{PUBLIC_SUPPORT_EMAIL}</a>. Include the email address on your account and say you are requesting account and data deletion. Do not send a password or authentication token.</p>
  <p className="leading-relaxed">If you signed in through Google or Facebook, removing DrashX from your provider’s connected apps does not itself delete your DrashX account. Contact us to request deletion. The current Privacy Policy explains what data is deleted or may need to be retained.</p>
  <Link href="/legal/privacy" className={accountSecondaryButtonClass+" w-fit"}>Privacy Policy</Link>
 </main>;
}
