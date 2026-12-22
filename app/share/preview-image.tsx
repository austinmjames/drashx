import { ImageResponse } from "next/og";
import { DX_PATH } from "@/app/components/dx-monogram";

type Preview = { heading: string; subtitle: string; excerpt?: string };
export function previewImage({ heading, subtitle, excerpt }: Preview) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#18181B", color: "#FFFFFF", padding: "62px 76px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <svg viewBox="0 0 1024 700" width="92" height="63" fill="#FFFFFF" aria-hidden>
          <path d={DX_PATH} />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05 }}>{heading}</div>
          <div style={{ fontSize: 31, color: "#D4D4D8" }}>{subtitle}</div>
          {excerpt && <div style={{ fontSize: 32, lineHeight: 1.3, marginTop: 10 }}>{excerpt}</div>}
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
