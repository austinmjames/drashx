import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { pathAfterAcceptance, pendingAcceptances, type AcceptanceRecord } from "./lib/legal";
import { needsDetailsPrompt, pathAfterProfilePrompt } from "./lib/profile";
import { loadOwnProfile } from "./lib/profile-db";
import { releaseFeedPath } from "./lib/release-rss";
import { supabaseEnv } from "./lib/supabase/env";

function legalExempt(pathname: string) {
  return (
    pathname.startsWith("/legal") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/api")
  );
}

function profileExempt(pathname: string) {
  return pathname === "/account/details" || pathname.startsWith("/account/details/");
}

function redirectKeepingCookies(response: NextResponse, url: URL) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of response.headers.getSetCookie()) {
    redirect.headers.append("set-cookie", cookie);
  }
  return redirect;
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === releaseFeedPath) return NextResponse.next();
  const { url, key, configured } = supabaseEnv();
  if (!configured) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const { pathname, search } = request.nextUrl;
  if (!data.user || legalExempt(pathname)) return response;

  const { data: rows, error } = await supabase
    .from("legal_acceptances")
    .select("slug, version")
    .eq("user_id", data.user.id);
  if (error) return response;

  const pending = pendingAcceptances((rows ?? []) as AcceptanceRecord[]);
  if (pending.length > 0) {
    const acceptUrl = request.nextUrl.clone();
    acceptUrl.pathname = "/legal/accept";
    acceptUrl.search = "";
    acceptUrl.searchParams.set("next", pathAfterAcceptance(`${pathname}${search}`));
    return redirectKeepingCookies(response, acceptUrl);
  }

  if (profileExempt(pathname)) return response;

  const profile = await loadOwnProfile(supabase, data.user.id);
  if (!profile.ok || !needsDetailsPrompt(profile.profile)) return response;

  const detailsUrl = request.nextUrl.clone();
  detailsUrl.pathname = "/account/details";
  detailsUrl.search = "";
  detailsUrl.searchParams.set("next", pathAfterProfilePrompt(pathAfterAcceptance(`${pathname}${search}`)));
  return redirectKeepingCookies(response, detailsUrl);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
