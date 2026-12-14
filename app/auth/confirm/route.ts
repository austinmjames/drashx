import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { destinationAfterSignIn } from "@/lib/legal-gate";
import { safeNextPath } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"));
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/login?error=not-configured", url.origin));
  }

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return finish(supabase, next, url.origin);
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return finish(supabase, next, url.origin);
  }

  return NextResponse.redirect(new URL("/login?error=confirm-failed", url.origin));
}

async function finish(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  next: string,
  origin: string,
) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return NextResponse.redirect(new URL("/login?error=confirm-failed", origin));
  }
  const destination = await destinationAfterSignIn(supabase, data.user, next);
  return NextResponse.redirect(new URL(destination, origin));
}
