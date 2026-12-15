import { chapterSeo } from "@/lib/public-seo";
import { previewImage } from "../../../preview-image";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ book: string; chapter: string }> },
) {
  const { book, chapter } = await params;
  const info = chapterSeo(book, chapter);
  if (!info) return new Response("Not found", { status: 404 });
  return previewImage({
    heading: info.heading,
    subtitle: `${info.original} & English (${info.translation})`,
    excerpt: info.excerpt,
  });
}
