/** Cookie-signed browser writes must come from the site itself. */
export function sameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site"), origin = request.headers.get("origin"), url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host, protocol = request.headers.get("x-forwarded-proto") === "https" ? "https:" : url.protocol;
  return (!site || site === "same-origin" || site === "none") && (!origin || origin === protocol + "//" + host);
}
