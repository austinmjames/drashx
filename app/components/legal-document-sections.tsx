import { LegalProse } from "@/app/components/legal-prose";
import type { LegalDocument } from "@/lib/legal";

/** The public document and Settings use the same text, structure, and link renderer. */
export function LegalDocumentSections({
  document,
  headingLevel = "h2",
}: {
  document: LegalDocument;
  headingLevel?: "h2" | "h3" | "h4";
}) {
  const Heading = headingLevel;

  return (
    <article className="flex min-w-0 flex-col gap-8">
      {document.sections.map((section) => (
        <section key={section.heading} className="flex min-w-0 flex-col gap-3">
          <Heading className="text-xl font-semibold leading-snug">{section.heading}</Heading>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-base leading-[1.65] wrap-break-word">
              <LegalProse text={paragraph} />
            </p>
          ))}
          {section.bullets ? (
            <ul className="flex list-disc flex-col gap-2 ps-5 text-base leading-[1.65]">
              {section.bullets.map((bullet) => (
                <li key={bullet} className="wrap-break-word">
                  <LegalProse text={bullet} />
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </article>
  );
}
