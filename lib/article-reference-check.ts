import type { SupabaseClient } from "@supabase/supabase-js";
import { parseArticleReference, type ArticleReference } from "./article-reference";

type Node = { type: string; attrs?: object; content?: Node[] };
const limits = { targets: 50, references: 100 };

/** Every reference must point to an article the writer can read in this project. Its words become that article's
 * current title, whatever was sent. Changes `document` and returns what is wrong, or null. */
export async function refreshArticleReferences(supabase: SupabaseClient, project: number, document: Node, place: "note" | "article"): Promise<string | null> {
  const found: ArticleReference[] = [];
  (function collect(node: Node) {
    if (node.type === "articleReference" && node.attrs) found.push(node.attrs as ArticleReference);
    node.content?.forEach(collect);
  })(document);
  if (!found.length) return null;
  const ids = [...new Set(found.map(item => item.articleId))];
  if (ids.length > limits.targets) return `Use no more than ${limits.targets} different article references in one ${place}.`;
  if (found.length > limits.references) return `Use no more than ${limits.references} article references in one ${place}.`;
  const { data, error } = await supabase.from("chapter_intro_articles").select("id,title").eq("project_id", project).in("id", ids);
  if (error) return "Article references could not be checked. Try again.";
  const titles = new Map((data ?? []).map(row => [row.id as number, (row.title as string | null)?.trim() || "Untitled article"]));
  for (const reference of found) {
    const title = titles.get(reference.articleId);
    if (title === undefined) return `“${reference.label}” is no longer available in this project. Remove that reference and try again.`;
    const current = parseArticleReference({ articleId: reference.articleId, label: title });
    if (!current) return "Choose a valid project article.";
    reference.label = current.label;
  }
  return null;
}
