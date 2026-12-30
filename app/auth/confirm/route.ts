import {confirmationReturn} from "@/lib/auth-return-path";
import { NextResponse } from "next/server";
import { destinationAfterSignIn } from "@/lib/legal-gate";
import { pathAfterAcceptance } from "@/lib/legal";
import { signupNextPath } from "@/lib/signup-retry";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = signupNextPath(pathAfterAcceptance(confirmationReturn(url)));
  const supabase = await createClient();
  if (!supabase) {
    return failure("not-configured", next, url.origin);
  }

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  // Signup links can verify directly, including in a different browser.
  // Keep previously issued PKCE links working without exchanging two credentials.
  if (tokenHash && (type === "email" || type === "signup")) {
    const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }).catch(() => null);
    if (result && !result.error) {
      if (result.data.session) return finish(supabase, next, url.origin);
      if (result.data.user?.email_confirmed_at) return manualLogin(next, url.origin);
    }
  } else if (code) {
    const result = await supabase.auth.exchangeCodeForSession(code).catch(() => null);
    if (result && !result.error) return finish(supabase, next, url.origin);
  }

  return failure("confirm-failed", next, url.origin);
}

async function finish(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  next: string,
  origin: string,
) {
  const data = await supabase.auth.getUser().then(result => result.data).catch(() => null);
  if (!data?.user) {
    return failure("confirm-failed", next, origin);
  }
  const destination = await destinationAfterSignIn(supabase, data.user, next);
  return NextResponse.redirect(new URL(destination, origin));
}

function manualLogin(next: string, origin: string) {
  const target = new URL("/login", origin);
  target.searchParams.set("notice", "confirmed");
  target.searchParams.set("next", next);
  return NextResponse.redirect(target);
}

function failure(error: "not-configured" | "confirm-failed", next: string, origin: string) {
  const target = new URL("/login", origin);
  target.searchParams.set("error", error);
  target.searchParams.set("next", next);
  return NextResponse.redirect(target);
}
