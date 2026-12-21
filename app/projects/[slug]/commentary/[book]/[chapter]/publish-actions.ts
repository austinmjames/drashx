"use server";

import { revalidatePath } from "next/cache";
import { commentaryContext, type CommentaryRoute } from "./context";
import { publishedCommentaryPath } from "@/lib/public-commentary";

export type PublishResult = { error?: string; href?: string };

export async function publishCommentaryPage(route: CommentaryRoute, kind: "commentary" | "introduction", sourceId: number): Promise<PublishResult> {
  const ctx = await commentaryContext(route);
  if (!ctx.isOwner) return { error: "Only the project owner can publish this page." };
  const { data, error } = await ctx.supabase.rpc("publish_commentary_page", {
    p_project: ctx.project.id,
    p_kind: kind,
    p_source: sourceId,
    p_book: ctx.catalog.slug,
    p_chapter: ctx.number,
  });
  if (error || typeof data !== "string") return { error: error?.message?.includes("terms") ? "Accept the current terms before publishing." : "The page could not be published." };
  const href = publishedCommentaryPath(route.slug, ctx.catalog.slug, ctx.number, data);
  revalidatePath(href);
  revalidatePath(`/read/${ctx.catalog.slug}/${ctx.number}`);
  return { href };
}

export async function unpublishCommentaryPage(route: CommentaryRoute, kind: "commentary" | "introduction", sourceId: number): Promise<PublishResult> {
  const ctx = await commentaryContext(route);
  if (!ctx.isOwner) return { error: "Only the project owner can unpublish this page." };
  const { error } = await ctx.supabase.rpc("unpublish_commentary_page", {
    p_project: ctx.project.id,
    p_kind: kind,
    p_source: sourceId,
  });
  if (error) return { error: "The page could not be unpublished." };
  revalidatePath(`/read/${ctx.catalog.slug}/${ctx.number}`);
  return {};
}
