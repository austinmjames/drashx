import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { analyticsAsksFirst } from "./analytics-choice";
import { readAnalyticsPreference, type AnalyticsPreference } from "./analytics-privacy";
import { currentUser } from "./supabase/server";

export type AnalyticsVisitor = { asksFirst: boolean; member: string | null; saved: AnalyticsPreference | null };

/** What the browser needs to know about this visitor: whether to wait for an answer, and any answer saved with the account. */
export async function analyticsVisitor(): Promise<AnalyticsVisitor> {
  const [request, { supabase, user }] = await Promise.all([headers(), currentUser()]);
  const asksFirst = analyticsAsksFirst(request.get("x-vercel-ip-country"), request.get("x-vercel-ip-country-region"));
  if (!supabase || !user) return { asksFirst, member: null, saved: null };
  const { data } = await supabase.from("analytics_choices").select("choice,notice_version,chosen_at").eq("user_id", user.id).maybeSingle();
  return {
    asksFirst,
    // Not the account ID: a one-way code that only shows two visits were the same member.
    member: createHash("sha256").update(`drashx-analytics:${user.id}`).digest("hex").slice(0, 32),
    saved: data ? readAnalyticsPreference(JSON.stringify({ choice: data.choice, version: data.notice_version, chosenAt: Date.parse(data.chosen_at) })) : null,
  };
}
