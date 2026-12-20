import Link from "next/link";
import { BookOpenText, ChevronRight, FileText, Shield } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Scale } from "lucide-react";
import { LegalDocumentSections } from "@/app/components/legal-document-sections";
import { InformationPageHeading, informationLinkClass } from "@/app/components/information-page-heading";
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
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6 sm:py-8">
      <InformationPageHeading title={doc.title} icon={<Icon strokeWidth={1.5} />}>
        <p className="text-sm text-fg-secondary-elevated">Version {doc.version}</p>
      </InformationPageHeading>
      <nav aria-label="Other legal documents" className="flex flex-wrap gap-x-3 gap-y-0 border-b border-border-subtle pb-1">
        {LEGAL_DOCUMENTS.filter((item) => item.slug !== doc.slug).map((item) => (
          <Link key={item.slug} href={`/legal/${item.slug}`} className={informationLinkClass}>
            {item.title}<ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" strokeWidth={1.5} />
          </Link>
        ))}
      </nav>
      <LegalDocumentSections document={doc} />
    </main>
  );
}
