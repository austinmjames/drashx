"use server";

import { redirect } from "next/navigation";
import { requestOrigin } from "@/lib/origin";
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
  if (!email.includes("@") || password.length < 6) {
    redirect("/register?error=invalid");
  }

  const origin = await requestOrigin();
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}` },
  });

  if (error) {
    redirect(`/register?error=${encodeURIComponent(error.message)}`);
  }
  if (data.session) {
    await supabase.rpc("accept_my_invites");
    redirect(next);
  }
  redirect(`/login?notice=confirm&next=${encodeURIComponent(next)}`);
}

export async function login(formData: FormData) {
  const supabase = await createClient();
  if (!supabase) redirect("/login?error=not-configured");

  const email = emailOf(formData);
  const password = passwordOf(formData);
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    redirect(`/login?error=credentials&next=${encodeURIComponent(next)}`);
  }
  await supabase.rpc("accept_my_invites");
  redirect(next);
}
