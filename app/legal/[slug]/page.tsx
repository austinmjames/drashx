import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Scale } from "lucide-react";
import { LegalDocumentSections } from "@/app/components/legal-document-sections";
import { LEGAL_DOCUMENTS, documentBySlug } from "@/lib/legal";

export function generateStaticParams() {
  return LEGAL_DOCUMENTS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = documentBySlug(slug);
  if (!doc) return { title: "Legal · DrashX" };
  return {
    title: `${doc.title} · DrashX`,
    description: doc.sections[0]?.paragraphs[0] ?? doc.title,
  };
}

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = documentBySlug(slug);
  if (!doc) notFound();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <Scale aria-hidden="true" strokeWidth={1.5} className="size-6" />
        <h1 className="text-[28px] font-semibold leading-[1.25]">{doc.title}</h1>
        <p className="text-sm text-foreground/70">Version {doc.version}</p>
      </header>
      <LegalDocumentSections document={doc} />
    </main>
  );
}
