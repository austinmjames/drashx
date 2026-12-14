"use server";

import { redirect } from "next/navigation";
import { destinationAfterSignIn, recordCurrentLegalAcceptance } from "@/lib/legal-gate";
import { agreedToLegal, legalAcceptanceMetadata, pathAfterAcceptance } from "@/lib/legal";
import { requestOrigin } from "@/lib/origin";
import { normalizeFullName, profileSignupData, religionFromForm } from "@/lib/profile";
import { safeNextPath } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";

function emailOf(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

function passwordOf(formData: FormData) {
  return String(formData.get("password") ?? "");
}

export async function register(formData: FormData) {
  const supabase = await createClient();
  if (!supabase) redirect("/register?error=not-configured");

  const email = emailOf(formData);
  const password = passwordOf(formData);
  const next = pathAfterAcceptance(String(formData.get("next") ?? ""));
  const back = `/register?next=${encodeURIComponent(next)}`;
  if (!email.includes("@") || password.length < 6) {
    redirect(`${back}&error=invalid`);
  }
  if (!agreedToLegal(formData)) {
    redirect(`${back}&error=terms`);
  }
  const name = normalizeFullName(formData.get("full_name"));
  if ("error" in name) {
    redirect(`${back}&error=${name.error === "long" ? "long" : "name"}`);
  }
  const religion = religionFromForm(formData.get("religion"));
  if ("error" in religion) {
    redirect(`${back}&error=religion`);
  }

  const origin = await requestOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}`,
      data: {
        legal_acceptance: legalAcceptanceMetadata(),
        ...profileSignupData(name.name, religion.religion),
      },
    },
  });

  if (error) {
    redirect(`${back}&error=${encodeURIComponent(error.message)}`);
  }
  if (data.session && data.user) {
    const saved = await recordCurrentLegalAcceptance(supabase, data.user.id);
    if (saved) redirect(`/legal/accept?error=save&next=${encodeURIComponent(next)}`);
    redirect(await destinationAfterSignIn(supabase, data.user, next));
  }
  redirect(`/login?notice=confirm&next=${encodeURIComponent(next)}`);
}

export async function login(formData: FormData) {
  const supabase = await createClient();
  if (!supabase) redirect("/login?error=not-configured");

  const email = emailOf(formData);
  const password = passwordOf(formData);
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    redirect(`/login?error=credentials&next=${encodeURIComponent(next)}`);
  }
  redirect(await destinationAfterSignIn(supabase, data.user, next));
}
