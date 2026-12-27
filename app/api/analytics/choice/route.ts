import { analyticsSettings } from "@/lib/analytics-config";
import { choiceCookie, decodeChoice, encodeChoice, visitorCookie, visitorFrom, visitorLifetime } from "@/lib/analytics-choice";
import { analyticsNoticeVersion, analyticsPreferenceLifetime, readAnalyticsPreference } from "@/lib/analytics-privacy";
import { isJsonRequest, readSmallJson } from "@/lib/request-json";
import { currentUser } from "@/lib/supabase/server";
import { cookies } from "next/headers";

const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });

/** Only our own pages may record an answer. A browser may leave Origin out, but then it must say the request came from this site. */
function fromHere(request: Request) {
  const origin = request.headers.get("origin"), site = request.headers.get("sec-fetch-site");
  if (!origin || origin === "null") return site === "same-origin";
  try { return new URL(origin).host === request.headers.get("host") && site !== "cross-site"; } catch { return false; }
}

/** Keeps an analytics answer in a cookie the browser does not clear after a week, and with the account when signed in. Nothing is sent to Google. */
export async function POST(request: Request) {
  const settings = analyticsSettings();
  if (!settings) return reply(404);
  if (!fromHere(request) || !isJsonRequest(request)) return reply(403);
  let input: unknown;
  try { input = await readSmallJson(request, 200); } catch { return reply(400); }
  // A device clock that runs fast must not turn an answer into one from the future.
  if (input && typeof input === "object" && "chosenAt" in input && typeof input.chosenAt === "number") input.chosenAt = Math.min(input.chosenAt, Date.now());
  const answer = readAnalyticsPreference(JSON.stringify(input));
  if (!answer) return reply(400);
  // A yes given under a privacy signal is not kept anywhere.
  if (request.headers.get("sec-gpc")?.trim() === "1" && answer.choice !== "decline") return reply(403);
  // A yes needs the policy that describes it to be the published one. A no is always kept.
  if (answer.choice !== "decline" && !await settings.policyIsCurrent()) return reply(403);
  const jar = await cookies(), keep = { path: "/", sameSite: "lax", secure: true } as const;
  // A slow request must not bring back an answer the visitor has since changed.
  const newer = decodeChoice(jar.get(choiceCookie)?.value);
  if (newer && newer.chosenAt > answer.chosenAt) return reply(409);
  jar.set(choiceCookie, encodeChoice(answer), { ...keep, maxAge: analyticsPreferenceLifetime[answer.choice] / 1_000 });
  if (answer.choice !== "decline") {
    const [a, b] = crypto.getRandomValues(new Uint32Array(2));
    // An existing number is kept, so a returning visitor stays the same visitor.
    jar.set(visitorCookie, visitorFrom(jar.get(visitorCookie)?.value) ?? `${a || 1}.${b || 1}`, { ...keep, maxAge: visitorLifetime });
  } else jar.delete(visitorCookie);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return reply(204);
  const { error } = await supabase.from("analytics_choices").upsert({ user_id: user.id, choice: answer.choice, notice_version: analyticsNoticeVersion, chosen_at: new Date(answer.chosenAt).toISOString() });
  // Kept in this browser, but not with the account.
  return reply(error ? 202 : 204);
}
