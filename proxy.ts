import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { pathAfterAcceptance } from "./lib/legal";
import { loadAcceptanceGateForNavigation } from "./lib/legal-gate";
import { needsDetailsPrompt, pathAfterProfilePrompt } from "./lib/profile";
import { loadOwnProfile } from "./lib/profile-db";
import { releaseFeedPath } from "./lib/release-rss";
import { isWorkEmbedPath } from "./lib/public-work-embed";
import { supabaseEnv } from "./lib/supabase/env";
import { recoveryConfiguration } from "./lib/password-recovery-settings";
import { isPublicResearchRead } from "./lib/verse-research";

function legalExempt(pathname: string) {
  return (
    pathname==="/join" || // Preserve the bearer fragment before account/acceptance redirects; /join applies its own gates.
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

// A stable route snapshot for the streamed navigation island. Overwrite any
// incoming value; this is presentation metadata, never an authorization input.
function forwardNavigationPath(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-drashx-navigation-path", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export async function proxy(request: NextRequest) {
  // Public cacheable research reads are independent of authentication. Avoid
  // refreshing a session or forwarding Set-Cookie on a shared-cache response.
  if (isPublicResearchRead(request.nextUrl.pathname, request.method, request.headers.has("next-action"))) return NextResponse.next();
  // Recovery is independent of the browser’s existing session. Disabled routes
  // must be an HTTP 404, not a streamed soft-not-found page.
  if (request.nextUrl.pathname === "/auth/recovery" || request.nextUrl.pathname.startsWith("/auth/recovery/")) {
    if (!recoveryConfiguration(process.env)) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } });
    return forwardNavigationPath(request);
  }
  // Keep disabled import pages as real 404s even when the page body streams.
  // The preview, apply, and undo handlers retain their own request-time gates.
  if (/^\/projects\/[^/]+\/import\/?$/.test(request.nextUrl.pathname) && process.env.DRASHX_PROJECT_IMPORT_PREVIEW_ENABLED !== "1") {
    return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
  }
  // Framed by other sites: the same page for everyone, with no session read or cookie set.
  if (isWorkEmbedPath(request.nextUrl.pathname)) return NextResponse.next();
  if (request.nextUrl.pathname === releaseFeedPath) return NextResponse.next();
  const { url, key, configured } = supabaseEnv();
  if (!configured) return forwardNavigationPath(request);

  let response = forwardNavigationPath(request);
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = forwardNavigationPath(request);
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const { pathname, search } = request.nextUrl;
  if (!data.user || legalExempt(pathname)) return response;

  // Match the acceptance page's authoritative published document versions.
  // An unavailable publication gets the same recovery page, not stale access.
  // The profile is read alongside, and only used once the agreement is current.
  const [gate, profile] = await Promise.all([
    loadAcceptanceGateForNavigation(supabase, data.user.id),
    profileExempt(pathname) ? null : loadOwnProfile(supabase, data.user.id),
  ]);
  if (gate.state !== "current") {
    const acceptUrl = request.nextUrl.clone();
    acceptUrl.pathname = "/legal/accept";
    acceptUrl.search = "";
    acceptUrl.searchParams.set("next", pathAfterAcceptance(`${pathname}${search}`));
    return redirectKeepingCookies(response, acceptUrl);
  }

  if (!profile?.ok || !needsDetailsPrompt(profile.profile)) return response;

  const detailsUrl = request.nextUrl.clone();
  detailsUrl.pathname = "/account/details";
  detailsUrl.search = "";
  detailsUrl.searchParams.set("next", pathAfterProfilePrompt(pathAfterAcceptance(`${pathname}${search}`)));
  return redirectKeepingCookies(response, detailsUrl);
}

export const config = {
  matcher: [
    // The offline shell and font files are account-independent public assets.
    // Match exact paths only; never skip a route just because it has an extension.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$|(?:offline-sw\\.js|manifest\\.webmanifest|maps/terrain/(?:v1|regional-v1)/terrain\\.json|fonts/NotoNaskhArabic-Regular\\.ttf|offline/(?:index\\.html|theme\\.js|tokens\\.css|reader\\.css|public-data\\.js|reader\\.js|fonts/(?:hebrew\\.woff2|greek\\.woff2|greek-ext\\.woff2|LICENSE-hebrew\\.txt|LICENSE-greek\\.txt)))$).*)",
    // Preserve proxy checks for attempted server-action requests on these paths.
    { source: "/((?:offline-sw\\.js|manifest\\.webmanifest|maps/terrain/(?:v1|regional-v1)/terrain\\.json|fonts/NotoNaskhArabic-Regular\\.ttf|offline/(?:index\\.html|theme\\.js|tokens\\.css|reader\\.css|public-data\\.js|reader\\.js|fonts/(?:hebrew\\.woff2|greek\\.woff2|greek-ext\\.woff2|LICENSE-hebrew\\.txt|LICENSE-greek\\.txt))))", has: [{ type: "header", key: "next-action" }] },
  ],
};
