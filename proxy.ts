import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { pathAfterAcceptance, pendingAcceptances, type AcceptanceRecord } from "./lib/legal";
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

export async function proxy(request: NextRequest) {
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
  if (pending.length === 0) return response;

  const acceptUrl = request.nextUrl.clone();
  acceptUrl.pathname = "/legal/accept";
  acceptUrl.search = "";
  acceptUrl.searchParams.set("next", pathAfterAcceptance(`${pathname}${search}`));
  const redirect = NextResponse.redirect(acceptUrl);
  for (const cookie of response.headers.getSetCookie()) {
    redirect.headers.append("set-cookie", cookie);
  }
  return redirect;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
