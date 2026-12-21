import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { isPublishedCommentary, type PublishedCommentary, type PublishedCommentaryLink, publishedCommentaryPath } from "@/lib/public-commentary";

function publicClient() {
  const { url, key, configured } = supabaseEnv();
  if (!configured) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export async function loadPublishedCommentary(project: string, book: string, chapter: number, slug: string): Promise<PublishedCommentary | null> {
  const db = publicClient();
  if (!db) return null;
  const { data, error } = await db.rpc("read_published_commentary", {
    p_project: project, p_book: book, p_chapter: chapter, p_slug: slug,
  });
  if (error || !isPublishedCommentary(data)) return null;
  return data;
}

export async function loadPublishedCommentaryLinks(book: string, chapter: number): Promise<PublishedCommentaryLink[]> {
  const db = publicClient();
  if (!db) return [];
  const { data, error } = await db.rpc("list_published_commentary_for_chapter", { p_book: book, p_chapter: chapter });
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    if (typeof item.project_slug !== "string" || typeof item.book_slug !== "string" || typeof item.chapter !== "number" || typeof item.slug !== "string" || typeof item.title !== "string" || typeof item.reference !== "string") return [];
    return [{ href: publishedCommentaryPath(item.project_slug, item.book_slug, item.chapter, item.slug), title: item.title, reference: item.reference }];
  });
}

export async function loadPublishedCommentarySitemap(): Promise<{ path: string; lastmod: string }[]> {
  const db = publicClient();
  if (!db) return [];
  const { data, error } = await db.rpc("list_published_commentary_sitemap");
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    if (typeof item.project_slug !== "string" || typeof item.book_slug !== "string" || typeof item.chapter !== "number" || typeof item.slug !== "string" || typeof item.updated_at !== "string") return [];
    const lastmod = item.updated_at.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) return [];
    return [{ path: publishedCommentaryPath(item.project_slug, item.book_slug, item.chapter, item.slug), lastmod }];
  });
}
