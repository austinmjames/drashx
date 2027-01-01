import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import {actionButtonClass} from "@/app/components/action-button";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, ChevronRight, Keyboard, Mail, ScrollText, Tag } from "lucide-react";
import { PUBLIC_SUPPORT_MAILTO } from "@/lib/public-support";
import { analyticsControls } from "@/lib/analytics-controls";
import { loadAccountShell } from "@/lib/account-shell";
import { accountResult, settingsAccountLoginHref, type AccountSearchParams } from "@/lib/settings-account";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { AdminLink } from "./admin-link";
import { ResetTips } from "./reset-tips";
import { FeedbackRow } from "./feedback-row";
import { Referrals } from "./referrals";
import { AccountSettings, SecuritySettings } from "./account-settings";
import { FollowConnections } from "./follow-connections";
import { MessageSettings } from "@/app/messages/message-settings";
import { BlockedProfiles } from "./blocked-profiles";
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
  const [account, params, metrics] = await Promise.all([loadAccountShell(), searchParams, analyticsControls()]);
  const result = accountResult(params);
  const accountOpen = params.section === "account" || Boolean(result.error || result.saved || result.password);
  const initial: SettingsSectionId = result.password || params.section === "security" ? "security" : accountOpen ? "account" : params.section === "help" || params.section === "legal" ? params.section : "account";

  return (
    <main className={pageFrame("split")}>
      <PageHeader title="Settings"/>
      <SettingsSegments initial={initial} signedIn={account.signedIn}
        account={account.signedIn ? <><AccountSettings account={account} params={params}/><Suspense fallback={null}><FollowConnections/></Suspense><Suspense fallback={null}><Referrals/></Suspense><Suspense fallback={null}><AdminLink/></Suspense></> : (
          <div className="grid gap-3">
            {!supabaseEnv().configured ? <NotConfigured /> : null}
            <Link href={settingsAccountLoginHref()} className={`${settingsLink} w-fit`}>Log in</Link>
          </div>
        )}
        security={account.signedIn?<><SecuritySettings params={params}/><Suspense fallback={null}><MessageSettings/></Suspense><Suspense fallback={null}><BlockedProfiles/></Suspense></>:<Link href={settingsAccountLoginHref()} className={settingsLink}>Log in to change your password</Link>}
        help={<HelpSettings />}
        legal={<LegalSettings analytics={account.signedIn&&metrics.shown} analyticsVerified={metrics.verified} />}
      />
    </main>
  );
}

const settingsLink = actionButtonClass("tonal");

function HelpSettings(){
  const tools=[{href:"/help/user-guide",label:"User Guide",icon:BookOpen},{href:"/help/keyboard-shortcuts",label:"Keyboard shortcuts",icon:Keyboard},{href:PUBLIC_SUPPORT_MAILTO,label:"Email support",icon:Mail},{href:"/changelog",label:"Changelog",icon:ScrollText},{href:"/pricing",label:"Pricing",icon:Tag}];
  return <ul className="divide-y divide-border-subtle">{tools.map(({href,label,icon:Icon})=><li key={href}><Link href={href} className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Icon className="size-4 shrink-0 text-fg-secondary" aria-hidden="true"/><span className="flex-1">{label}</span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/></Link></li>)}<Suspense fallback={null}><FeedbackRow/></Suspense><li><ResetTips/></li></ul>;
}
