import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { readAnalyticsPreference, type AnalyticsPreference } from "./analytics-privacy";
import { currentUser } from "./supabase/server";

export type AnalyticsVisitor = { signal: boolean; member: string | null; saved: AnalyticsPreference | null;
  /** False when the answer kept with the account could not be read. It may be a no, so nothing is asked or counted on this page. */
  known: boolean };

/** What the browser needs to know about this visitor: any answer saved with the account. */
export async function analyticsVisitor(): Promise<AnalyticsVisitor> {
  const [{ supabase, user }, request] = await Promise.all([currentUser(), headers()]);
  // A browser may send its privacy signal only as a header, where the page itself cannot see it.
  const signal = request.get("sec-gpc")?.trim() === "1";
  if (!supabase || !user) return { signal, member: null, saved: null, known: true };
  const { data, error } = await supabase.from("analytics_choices").select("choice,notice_version,chosen_at").eq("user_id", user.id).maybeSingle();
  return {
    signal,
    // Not the account ID: a one-way code that only shows two visits were the same member.
    member: createHash("sha256").update(`drashx-analytics:${user.id}`).digest("hex").slice(0, 32),
    saved: data ? readAnalyticsPreference(JSON.stringify({ choice: data.choice, version: data.notice_version, chosenAt: Date.parse(data.chosen_at) })) : null,
    known: !error,
  };
}
