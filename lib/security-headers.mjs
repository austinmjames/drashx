// The current Next cache-components/streamed renderer uses inline hydration
// scripts and styles. Report only while we validate the exact browser flows;
// do not switch to a blocking CSP or send private route URLs to a collector.
function connectionOrigins(raw) {
  if (!raw) return [];
  try {
    const u = new URL(raw);
    if (u.username || u.password || u.search || u.hash || u.pathname !== "/") return [];
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
    if (u.protocol !== "https:" && !(loopback && u.protocol === "http:")) return [];
    const socket = new URL(u.origin);
    socket.protocol = u.protocol === "https:" ? "wss:" : "ws:";
    return [u.origin, socket.origin];
  } catch {
    return [];
  }
}

export function browserSecurityHeaders(env = process.env) {
  // Google Analytics, loaded only after the visitor allows it (or, for basic counting, where the law does not ask first).
  const google = ["https://www.googletagmanager.com", "https://www.google-analytics.com", "https://region1.google-analytics.com", "https://analytics.google.com", "https://stats.g.doubleclick.net", "https://www.google.com"];
  const connections = ["'self'", ...connectionOrigins(env.NEXT_PUBLIC_SUPABASE_URL), ...google];
  const script = ["'self'", "'unsafe-inline'", google[0]];
  if (env.NODE_ENV === "development") script.push("'unsafe-eval'");
  const csp = [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${google.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connections.join(" ")}`,
    "frame-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join("; ");
  return [
    { key: "Content-Security-Policy-Report-Only", value: csp },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ];
}
