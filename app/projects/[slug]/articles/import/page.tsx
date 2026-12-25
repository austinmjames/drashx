import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { ProOnly } from "@/app/components/pro-only";
import { StatusNotice } from "@/app/components/status-notice";
import { loadArticleLimit } from "@/lib/article-limit-server";
import { projectArticlesHref } from "@/lib/article-manager";
import { loadImportPro } from "@/lib/project-import-pro";
import { saveManagerIntro } from "../../commentary/[book]/[chapter]/introductions/actions";
import { managerContext, managerList } from "../manager-data";
import { WordImport } from "./word-import";

export const metadata: Metadata = { title: "Import from Word · DrashX", robots: { index: false, follow: false } };
type Props = { params: Promise<{ slug: string }> };
export default function Page(props: Props) {
  return <Suspense fallback={<PageLoading title="Import from Word" shape="list" />}><Content {...props} /></Suspense>;
}
async function Content({ params }: Props) {
  const { slug } = await params, ctx = await managerContext(slug);
  if (!ctx.canEdit) notFound();
  const [limit, listing, pro] = await Promise.all([loadArticleLimit(ctx.supabase, ctx.project.id), managerList(ctx), loadImportPro(ctx.supabase, ctx.project.id)]);
  const href = projectArticlesHref(slug), titles = (listing?.articles ?? []).filter(article => article.scope === "project").flatMap(article => article.title ?? []);
  // The same save the article editor uses, so its access rules and limits apply to every article.
  return <main className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 py-5 sm:px-6">
    <PageHeader title="Import from Word" back={{ href, label: "Back to articles" }} />
    {pro === null ? <StatusNotice tone="error" retry>Your access to importing could not be checked.</StatusNotice> : !pro ? <ProOnly>Pro lets you turn a Word manuscript into articles.</ProOnly> : <WordImport limit={limit} titles={titles} articlesHref={href} save={saveManagerIntro.bind(null, { slug, book: "genesis", chapter: "1" }, null, "project")} />}
  </main>;
}
