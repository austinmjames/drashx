"use server";

import { redirect } from "next/navigation";
import { agreedToLegal, pathAfterAcceptance } from "@/lib/legal";
import { recordCurrentLegalAcceptance } from "@/lib/legal-gate";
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

  const saved = await recordCurrentLegalAcceptance(supabase, data.user.id);
  if (saved) redirect(`${back}&error=save`);

  await supabase.rpc("accept_my_invites");
  redirect(next);
}
