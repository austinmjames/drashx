import { loadPublishedCommentary } from "@/lib/load-published-commentary";
import { commentaryExcerpt, parsePublishedCommentaryRoute } from "@/lib/public-commentary";
import { previewImage } from "@/app/share/preview-image";

export async function GET(_request: Request, { params }: { params: Promise<{ project: string; book: string; chapter: string; slug: string }> }) {
  const route = await params;
  const parsed = parsePublishedCommentaryRoute(route.project, route.book, route.chapter, route.slug);
  const page = parsed ? await loadPublishedCommentary(parsed.project, parsed.book, parsed.chapter, parsed.slug) : null;
  if (!page) return new Response("Not found", { status: 404 });
  return previewImage({
    heading: page.title,
    subtitle: page.reference,
    excerpt: commentaryExcerpt(page.body),
  });
}
