import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Scale } from "lucide-react";
import { LegalProse } from "@/app/components/legal-prose";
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
      <article className="flex flex-col gap-8">
        {doc.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold leading-snug">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-base leading-[1.65] break-words">
                <LegalProse text={paragraph} />
              </p>
            ))}
            {section.bullets ? (
              <ul className="flex list-disc flex-col gap-2 ps-5 text-base leading-[1.65]">
                {section.bullets.map((bullet) => (
                  <li key={bullet} className="break-words">
                    <LegalProse text={bullet} />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </article>
    </main>
  );
}
