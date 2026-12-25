import { readAvatarCode } from "@/lib/avatar";
import { avatarSvg } from "@/lib/avatar-svg";

/** One look as an image. The address says how it looks and nothing else, so anyone may keep it. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code, avatar = code.endsWith(".svg") ? readAvatarCode(code.slice(0, -4)) : null;
  if (!avatar) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  return new Response(avatarSvg(avatar), { headers: {
    "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable", "X-Robots-Tag": "noindex",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox", "X-Content-Type-Options": "nosniff",
  } });
}
