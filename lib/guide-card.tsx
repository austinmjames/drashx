import { DX_PATH } from "@/app/components/dx-monogram";

export const guideCardSize = { width: 1200, height: 630 };
/** How wide the picture is on the card. The words keep the rest, so they never sit on top of it. */
const pictureWidth = 500;

/** The picture people see when a guide's link is shared: its title, category and the DX mark, beside the guide's own picture when it has one. */
export function GuideCard({ title, label, picture }: { title: string; label: string; picture?: { src: string; focus?: string } }) {
  const size = picture ? (title.length > 85 ? 40 : title.length > 58 ? 46 : 54) : title.length > 85 ? 48 : title.length > 58 ? 56 : 66;
  return <div style={{ width: "100%", height: "100%", display: "flex", background: "#f5f5f4", color: "#202124" }}>
    <div style={{ width: picture ? guideCardSize.width - pictureWidth : guideCardSize.width, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: picture ? "52px 48px 52px 60px" : "58px 76px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <svg viewBox="0 0 1024 700" width="100" height="68" fill="#202124"><path d={DX_PATH} /></svg>
        <div style={{ display: "flex", border: "2px solid #b5bdca", borderRadius: 30, padding: "10px 22px", fontSize: 28, color: "#234e84" }}>{label}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ background: "#2161a6", width: 100, height: 7, borderRadius: 4 }} />
        <div style={{ display: "flex", fontSize: size, fontWeight: 700, lineHeight: 1.13, wordBreak: "break-word" }}>{title}</div>
      </div>
      <div style={{ display: "flex", color: "#54565a", fontSize: 29 }}>DrashX · Guides</div>
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element -- drawn into the card image, not a page */}
    {picture && <img alt="" src={picture.src} width={pictureWidth} height={guideCardSize.height} style={{ objectFit: "cover", objectPosition: picture.focus ?? "center" }} />}
  </div>;
}
