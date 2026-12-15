import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";

type Props = PageProps<"/projects/[slug]/english/[book]/[chapter]">;

export default function ProjectEnglishPage(props: Props) {
  return <Suspense fallback={<main><ReaderSkeleton /></main>}><OpenStudio {...props} /></Suspense>;
}

async function OpenStudio({ params, searchParams }: Props): Promise<never> {
  const { slug, book, chapter } = await params;
  const { edit } = await searchParams;
  const selector = typeof edit === "string" && /^[1-9]\d{0,15}$/.test(edit) ? edit : "first";
  const parts = [slug, book, chapter].map(encodeURIComponent);
  redirect(`/projects/${parts[0]}/commentary/${parts[1]}/${parts[2]}?edit=${selector}${selector === "first" ? "" : `#verse-${selector}`}`);
}
