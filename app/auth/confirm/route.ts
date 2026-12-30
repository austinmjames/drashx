import {authReturnFromUrl} from "@/lib/auth-return-path";
import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { destinationAfterSignIn } from "@/lib/legal-gate";
import { pathAfterAcceptance } from "@/lib/legal";
import { signupNextPath } from "@/lib/signup-retry";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = signupNextPath(pathAfterAcceptance(authReturnFromUrl(url.searchParams)));
  const supabase = await createClient();
  if (!supabase) {
    return failure("not-configured", next, url.origin);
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

  return failure("confirm-failed", next, url.origin);
}

async function finish(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  next: string,
  origin: string,
) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return failure("confirm-failed", next, origin);
  }
  const destination = await destinationAfterSignIn(supabase, data.user, next);
  return NextResponse.redirect(new URL(destination, origin));
}

function failure(error: "not-configured" | "confirm-failed", next: string, origin: string) {
  const target = new URL("/login", origin);
  target.searchParams.set("error", error);
  target.searchParams.set("next", next);
  return NextResponse.redirect(target);
}
