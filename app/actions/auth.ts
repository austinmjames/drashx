"use server";

import { optedInReferral, referralCode } from "@/lib/account-referrals";
import { redirect } from "next/navigation";
import { destinationAfterSignIn, recordCurrentLegalAcceptance } from "@/lib/legal-gate";
import { agreedToLegal, legalAgreementIsCurrent, legalAcceptanceMetadata, pathAfterAcceptance } from "@/lib/legal";
import { currentAgreementDocuments } from "@/lib/privacy-publication";
import { requestOrigin } from "@/lib/origin";
import { normalizeFullName, profileSignupData } from "@/lib/profile";
import { collaborationName, registrationAvatar } from "@/lib/collaboration-identity";
import { registrationCustomAvatar } from "@/lib/registration-avatar";
import { loginFailure } from "@/lib/login-feedback";
import { signupFailure, signupNextPath, type SignupResult } from "@/lib/signup-retry";
import { createClient } from "@/lib/supabase/server";

function emailOf(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

function passwordOf(formData: FormData) {
  return String(formData.get("password") ?? "");
}

export async function registerAttempt(formData: FormData): Promise<SignupResult | { kind: "navigate"; href: string }> {
  const supabase = await createClient();
  if (!supabase) return { kind: "unavailable" };

  const email = emailOf(formData);
  const password = passwordOf(formData);
  const next = signupNextPath(pathAfterAcceptance(String(formData.get("next") ?? "")));
  if (!email.includes("@") || password.length < 6) {
    return { kind: "invalid" };
  }
  if (!agreedToLegal(formData)) {
    return { kind: "terms" };
  }
  const documents = await currentAgreementDocuments(supabase);
  if (!documents) return { kind: "unavailable" };
  if (!legalAgreementIsCurrent(formData, documents)) return { kind: "policy-changed" };
  const name = normalizeFullName(formData.get("full_name"));
  if ("error" in name) {
    return { kind: name.error === "long" ? "long" : "name" };
  }

  const identity=await supabase.rpc("collaboration_identity_available");
  if(identity.error||identity.data!==true)return {kind:"unavailable"};
  const displayName=collaborationName(formData.get("collaboration_name"));
  if(!displayName)return {kind:"display-name"};
  const avatarValue=formData.get("collaboration_avatar");
  const avatar=registrationAvatar(avatarValue);
  if(avatarValue&& !avatar)return {kind:"avatar"};
  const customValue=formData.get("registration_avatar");
  const redesignCapability=customValue?await supabase.rpc("registration_custom_avatar_redesign_available"):null;
  const custom=registrationCustomAvatar(customValue,redesignCapability?.data===true&&!redesignCapability.error);
  if(customValue&&(!custom||avatar))return {kind:"avatar"};
  if(custom){
    const capability=await supabase.rpc("registration_custom_avatar_available");
    if(capability.error||capability.data!==true)return {kind:"avatar"};
  }

  const accepted = legalAcceptanceMetadata(undefined, documents);
  const requestedReferral=optedInReferral(formData);
  const referralGate=requestedReferral?await supabase.rpc("account_referrals_available"):null;
  const signupReferral=referralGate?.data===true&&!referralGate.error?requestedReferral:null;
  const origin = await requestOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}`,
      data: {
        legal_acceptance: accepted,
        ...profileSignupData(name.name),
        collaboration_name:displayName,
        ...(avatar?{collaboration_avatar:avatar}:{}),
        ...(custom?{drashx_registration_avatar:custom}:{}),
        ...(signupReferral?{drashx_signup_referral_code:signupReferral}:{}),
      },
    },
  });

  if (error) {
    return signupFailure(error);
  }
  if (data.session && data.user) {
    const saved = await recordCurrentLegalAcceptance(supabase, data.user.id, accepted);
    if (saved) return { kind: "navigate", href: `/legal/accept?error=save&next=${encodeURIComponent(next)}` };
    return { kind: "navigate", href: await destinationAfterSignIn(supabase, data.user, next) };
  }
  return { kind: "navigate", href: `/register/check-email?next=${encodeURIComponent(next)}` };
}

/** Progressive fallback: safe codes, with no email, password, or raw provider text in the URL. */
export async function register(formData: FormData) {
  const result = await registerAttempt(formData);
  const next = signupNextPath(pathAfterAcceptance(String(formData.get("next") ?? "")));
  if (result.kind === "navigate") redirect(result.href);
  const params = new URLSearchParams({ next, error: result.kind === "cooldown" ? "throttle" : result.kind });
  const referral=referralCode(formData.get("referral_code"));if(referral)params.set("referral",referral);
  redirect(`/register?${params}`);
}

export type LoginError = "credentials" | "unavailable" | null;

export async function login(_previous: LoginError, formData: FormData): Promise<LoginError> {
  const supabase = await createClient();
  if (!supabase) return "unavailable";

  const email = emailOf(formData);
  const password = passwordOf(formData);
  const next = signupNextPath(pathAfterAcceptance(String(formData.get("next") ?? "")));
  const response = await supabase.auth.signInWithPassword({ email, password }).catch(() => null);
  if (!response || response.error || !response.data.user) return loginFailure(response?.error);
  redirect(await destinationAfterSignIn(supabase, response.data.user, next));
}
