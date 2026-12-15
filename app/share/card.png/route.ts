import { previewImage } from "../preview-image";

export function GET() {
  return previewImage({
    heading: "Read the original text",
    subtitle: "Hebrew Tanakh · Greek New Testament",
    excerpt: "Read chapter by chapter with an English translation beside the original.",
  });
}
