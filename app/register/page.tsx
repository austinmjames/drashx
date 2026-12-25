import { StatusNotice } from "@/app/components/status-notice";
import { pageTitleClass } from "@/app/components/page-header";
import type { Metadata } from "next";
import { LogIn } from "lucide-react";
import Link from "next/link";
import { NotConfigured } from "@/app/components/not-configured";
import { legalAgreementRevision } from "@/lib/legal";
import { currentAgreementDocuments } from "@/lib/privacy-publication";
import { createClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { referralCode } from "@/lib/account-referrals";
import { signupNextPath, signupResultFromQuery } from "@/lib/signup-retry";
import {SocialAuthOptions} from "@/app/components/social-auth-options";
import {availableSocialProviders} from "@/lib/social-auth-server";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = { title: "Register · DrashX", robots: { index: false, follow: false } };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = signupNextPath(params.next);
  const configured = supabaseEnv().configured;
  const supabase=await createClient();
  const [documents,identity,referrals,signupAvatar,signupAvatarRedesign,providers]=await Promise.all([currentAgreementDocuments(supabase),supabase?.rpc("collaboration_identity_available"),supabase?.rpc("account_referrals_available"),supabase?.rpc("registration_custom_avatar_available"),supabase?.rpc("registration_custom_avatar_redesign_available"),availableSocialProviders()]);
  const identityReady=identity?.data===true&&!identity.error;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <h1 className={pageTitleClass}>Register</h1>
      {!configured ? <NotConfigured /> : null}
      <SocialAuthOptions providers={documents&&identityReady?providers:[]} source="register" next={next} referralEnabled={referrals?.data===true&&!referrals.error} initialReferral={referrals?.data===true&&!referrals.error&&!!referralCode(params.referral)} error={params.social}/>
      {documents&&identityReady ? <RegistrationForm next={next} configured={configured} revision={legalAgreementRevision(documents)} initial={signupResultFromQuery(params.error)} referralEnabled={referrals?.data===true&&!referrals.error} initialReferral={referralCode(params.referral)} avatarEnabled={signupAvatar?.data===true&&!signupAvatar.error} avatarRedesign={signupAvatarRedesign?.data===true&&!signupAvatarRedesign.error}/>
        : <StatusNotice tone="error" retry>Registration is temporarily unavailable.</StatusNotice>}
      <p className="text-sm leading-6 text-fg-secondary">
        If email confirmation is on, you will get a message before you can log in. An invite
        addressed to this email is accepted after you agree to the current Terms and Privacy
        Policy.
      </p>
      <p className="text-sm">
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4"
        >
          <LogIn aria-hidden="true" className="size-4" /> Already registered? Log in
        </Link>
      </p>
    </main>
  );
}
