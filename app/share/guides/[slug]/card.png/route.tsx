import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { GuideCard, guideCardSize } from "@/lib/guide-card";
import { guidePictures } from "@/lib/guide-pictures";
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
  const picture = guide && guidePictures[guide.slug];
  // A missing picture leaves the plain card, never a broken preview.
  const bytes = picture && await readFile(join(process.cwd(), "public/guide-pictures", picture.file)).catch(() => null);
  return new ImageResponse(
    <GuideCard title={guide?.title ?? guideHubTitle} label={guide?.label ?? "Writing & research"}
      picture={picture && bytes ? { src: `data:image/${picture.file.endsWith(".png") ? "png" : "jpeg"};base64,${bytes.toString("base64")}`, focus: picture.focus } : undefined} />,
    { ...guideCardSize, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
