import { verseSeo } from "@/lib/public-seo";
import { previewImage } from "../../../../preview-image";

export async function GET(_request: Request, {params}: {params: Promise<{book:string;chapter:string;verse:string}>}) {
  const {book,chapter,verse} = await params;
  const info = verseSeo(book,chapter,verse);
  if (!info) return new Response("Not found", {status:404});
  return previewImage({heading:info.heading,subtitle:`${info.original} & English (${info.translation})`,excerpt:info.excerpt});
}
