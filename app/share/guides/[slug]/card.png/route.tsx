import { ImageResponse } from "next/og";
import { DX_PATH } from "@/app/components/dx-monogram";
import { findGuide, guides } from "@/lib/guides";
import { guideHubTitle } from "@/lib/guide-seo";

// Each published guide gets its own image; new guides follow the same template.
export function generateStaticParams() {
  return [{ slug: "library" }, ...guides.map(({ slug }) => ({ slug }))];
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (slug !== "library" && !guide) return new Response("Not found", { status: 404 });
  const title = guide?.title ?? guideHubTitle;
  const label = guide?.label ?? "Writing & research";
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "58px 76px", background: "#f5f5f4", color: "#202124" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <svg viewBox="0 0 1024 700" width="100" height="68" fill="#202124"><path d={DX_PATH} /></svg>
        <div style={{ display: "flex", border: "2px solid #b5bdca", borderRadius: 30, padding: "10px 22px", fontSize: 28, color: "#234e84" }}>{label}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ background: "#2161a6", width: 100, height: 7, borderRadius: 4 }} />
        <div style={{ display: "flex", fontSize: title.length > 85 ? 48 : title.length > 58 ? 56 : 66, fontWeight: 700, lineHeight: 1.13, wordBreak: "break-word" }}>{title}</div>
      </div>
      <div style={{ display: "flex", color: "#54565a", fontSize: 29 }}>DrashX · Guides</div>
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
