import Link from "next/link";
import { BookOpenText, ChevronRight, FileText, Shield } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Scale } from "lucide-react";
import { LegalDocumentSections } from "@/app/components/legal-document-sections";
import { LEGAL_DOCUMENTS, documentBySlug } from "@/lib/legal";
import { currentPrivacyPublication, preparedPrivacyCutover } from "@/lib/privacy-publication";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";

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
  if (doc.slug === "privacy" && preparedPrivacyCutover) {
    return <Suspense fallback={null}><VerifiedPrivacyNotice /></Suspense>;
  }
  return <LegalPage document={doc} />;
}

async function VerifiedPrivacyNotice() {
  const doc = await currentPrivacyPublication(await createClient());
  if (!doc) return <main className="mx-auto max-w-3xl px-4 py-12"><p role="alert">The current privacy notice is temporarily unavailable. Please try again shortly.</p></main>;
  return <LegalPage document={doc} />;
}

function LegalPage({ document: doc }: { document: NonNullable<ReturnType<typeof documentBySlug>> }) {
  const iconBySlug = { terms: Scale, privacy: Shield, "acceptable-use": FileText, attributions: BookOpenText } as const;
  const Icon = iconBySlug[doc.slug];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="grid gap-3 rounded-3xl bg-md-surface-container p-5 sm:p-7">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-md-secondary-container text-md-on-secondary-container"><Icon aria-hidden="true" strokeWidth={1.5} className="size-6" /></span>
        <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{doc.title}</h1>
        <p className="text-sm text-fg-secondary-elevated">Version {doc.version}</p>
      </header>
      <nav aria-label="Other legal documents" className="flex flex-wrap gap-2">
        {LEGAL_DOCUMENTS.filter((item) => item.slug !== doc.slug).map((item) => (
          <Link key={item.slug} href={`/legal/${item.slug}`} className="inline-flex min-h-12 items-center gap-1.5 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            {item.title}<ChevronRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </Link>
        ))}
      </nav>
      <LegalDocumentSections document={doc} />
    </main>
  );
}
