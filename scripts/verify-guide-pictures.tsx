// Guide previews: a guide with a picture shows it beside the title, never under the words; the others keep the plain card.
// Listed pictures must exist, be wide enough and belong to a guide. The sample picture here is drawn by this test.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { GuideCard, guideCardSize } from "../lib/guide-card";
import { guidePictures } from "../lib/guide-pictures";
import { guideImagePath } from "../lib/guide-seo";
import { guides } from "../lib/guides";

const folder = "public/guide-pictures";
async function main() {
  const listed = Object.entries(guidePictures).flatMap(([slug, picture]) => picture ? [[slug, picture] as const] : []);
  for (const [slug, picture] of listed) {
    assert(guides.some(guide => guide.slug === slug), slug + " is a guide");
    assert.match(picture.file, /^[a-z0-9-]+\.(jpg|png)$/); assert(picture.alt.trim().length >= 10, slug + " describes its picture");
    const bytes = readFileSync(`${folder}/${picture.file}`), info = await sharp(bytes).metadata();
    assert.equal(info.format, picture.file.endsWith(".png") ? "png" : "jpeg"); assert(bytes.length <= 500_000, slug + " is at most 500 KB");
    assert(info.width! >= 1200 && Math.abs(info.width! / info.height! - 16 / 9) < 0.02, slug + " is 16:9 and at least 1200 wide");
  }
  if (existsSync(folder)) assert.deepEqual(readdirSync(folder).filter(file => !listed.some(([, picture]) => picture.file === file)), [], "no unused pictures");

  assert.equal(guideImagePath("sample", {}), "/share/guides/sample/card.png");
  assert.equal(guideImagePath("sample", { sample: { file: "sample-2.jpg", alt: "A sample" } }), "/share/guides/sample/card.png?picture=sample-2.jpg");

  const sample = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#b4552d" } }).jpeg().toBuffer();
  const src = "data:image/jpeg;base64," + sample.toString("base64"), longest = [...guides].sort((a, b) => b.title.length - a.title.length)[0];
  for (const { title, label } of [longest, guides[0]]) {
    const draw = async (picture?: { src: string }) => Buffer.from(await new ImageResponse(<GuideCard title={title} label={label} picture={picture} />, guideCardSize).arrayBuffer());
    const card = await draw({ src }), info = await sharp(card).metadata();
    assert.deepEqual([info.width, info.height], [1200, 630]);
    if (process.env.DRASHX_SHOTS) writeFileSync(`${process.env.DRASHX_SHOTS}/guide-card-${title.length}.png`, card);
    const near = async (bytes: Buffer, left: number, width: number, color: number[]) => {
      const pixels = await sharp(bytes).removeAlpha().extract({ left, top: 0, width, height: 630 }).raw().toBuffer();
      for (let i = 0; i < pixels.length; i++) if (Math.abs(pixels[i] - color[i % 3]) > 6) return false;
      return true;
    };
    assert(await near(card, 702, 498, [180, 85, 45]), "the picture fills its side, with no words on it");
    assert(await near(card, 656, 42, [245, 245, 244]), "the words stop before the picture");
    assert(await near(await draw(), 1130, 70, [245, 245, 244]), "no picture, no gap: the plain card");
  }
  console.log("Guide previews: picture beside the words, plain card without one, and", listed.length, "listed pictures checked.");
}
void main();
