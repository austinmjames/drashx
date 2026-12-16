import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";
import { projectArticleReferenceHref } from "@/lib/article-reference";
import { introHref } from "@/app/projects/[slug]/commentary/[book]/[chapter]/introductions/data";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const missing = () => new Response("This page could not be found.", {
  status:404,headers:{...privateHeaders,"Content-Type":"text/plain; charset=utf-8"},
});
const navigate = (href: string) => new Response(null,{status:307,headers:{...privateHeaders,Location:href}});

export async function GET(_request: Request, {params}: { params: Promise<{ slug: string; article: string }> }) {
  const { slug, article } = await params;
  const id = Number(article);
  if (!/^[1-9]\d*$/.test(article) || !Number.isSafeInteger(id)) return missing();
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return navigate("/login?next=" + encodeURIComponent(projectArticleReferenceHref(slug, id)));
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) return missing();
  const { data: member } = await supabase.from("project_members").select("role")
    .eq("project_id", project.id).eq("user_id", user.id).maybeSingle();
  if (!member) return missing();
  const { data: row } = await supabase.from("chapter_intro_articles").select("id,scope,book_id,chapter_id,section_id")
    .eq("id", id).eq("project_id", project.id).maybeSingle();
  if (!row) return missing();
  let book = "genesis";
  let chapter = 1;
  if (row.scope === "chapter") {
    const { data: item } = await supabase.from("chapters").select("number,book_id").eq("id", row.chapter_id).maybeSingle();
    if (!item) return missing();
    const { data: parent } = await supabase.from("books").select("slug").eq("id", item.book_id).maybeSingle();
    if (!parent) return missing();
    book = parent.slug;
    chapter = item.number;
  } else if (row.scope === "book") {
    const { data: item } = await supabase.from("books").select("slug").eq("id", row.book_id).maybeSingle();
    const catalog = item && findCatalogBook(item.slug);
    if (!catalog) return missing();
    book = catalog.slug;
    chapter = catalog.chapters[0];
  } else if (row.scope === "parashah") {
    const { data: item } = await supabase.from("sections").select("range_start").eq("id", row.section_id).eq("kind", "parashah").maybeSingle();
    const [osis, number] = item?.range_start?.split(".") ?? [];
    if (!osis) return missing();
    const catalog = findCatalogBook(osis);
    if (!catalog) return missing();
    book = catalog.slug;
    chapter = Number(number);
  } else if (row.scope !== "project") {
    return missing();
  }
  if (!findCatalogBook(book)?.chapters.includes(chapter)) return missing();
  return navigate(introHref({ slug, book, chapter: String(chapter) }, id));
}
