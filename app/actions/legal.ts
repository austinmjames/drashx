"use server";

import { redirect } from "next/navigation";
import { agreedToLegal, legalAcceptanceMetadata, legalAgreementIsCurrent, pathAfterAcceptance } from "@/lib/legal";
import { recordCurrentLegalAcceptance } from "@/lib/legal-gate";
import { needsDetailsPrompt, pathAfterProfilePrompt } from "@/lib/profile";
import { loadOwnProfile } from "@/lib/profile-db";
import { currentAgreementDocuments } from "@/lib/privacy-publication";
import { createClient } from "@/lib/supabase/server";

export async function acceptLegal(formData: FormData) {
  const next = pathAfterAcceptance(String(formData.get("next") ?? ""));
  const back = `/legal/accept?next=${encodeURIComponent(next)}`;
  if (!agreedToLegal(formData)) {
    redirect(`${back}&error=terms`);
  }

  const supabase = await createClient();
  if (!supabase) redirect(`${back}&error=not-configured`);

  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }

  const documents = await currentAgreementDocuments(supabase);
  if (!documents) redirect(`${back}&error=unavailable`);
  if (!legalAgreementIsCurrent(formData, documents)) redirect(`${back}&error=policy-changed`);
  const saved = await recordCurrentLegalAcceptance(supabase, data.user.id, legalAcceptanceMetadata(undefined, documents));
  if (saved) redirect(`${back}&error=save`);

  await supabase.rpc("accept_my_invites");
  const profile = await loadOwnProfile(supabase, data.user.id);
  if (profile.ok && needsDetailsPrompt(profile.profile)) {
    redirect(`/account/details?next=${encodeURIComponent(pathAfterProfilePrompt(next))}`);
  }
  redirect(next);
}
