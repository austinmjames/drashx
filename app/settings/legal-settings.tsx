import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { LegalDocumentSections } from "@/app/components/legal-document-sections";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/lib/legal";

const summaryClass =
  "flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";
const linkClass =
  "inline-flex min-h-11 items-center self-start rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export function LegalSettings() {
  const policies = LEGAL_DOCUMENTS.filter((document) => document.slug !== "attributions");
  const attributions = LEGAL_DOCUMENTS.find((document) => document.slug === "attributions");

  return (
    <div className="grid min-w-0 gap-2">
      <details className="group/policies min-w-0 rounded-xl border border-border-subtle">
        <summary className={summaryClass}>
          Policies <ChevronDown aria-hidden className="size-4 shrink-0 group-open/policies:rotate-180" strokeWidth={1.5} />
        </summary>
        <div className="grid min-w-0 gap-2 px-3 pb-3">
          {policies.map((document) => (
            <DocumentDisclosure key={document.slug} document={document} headingLevel="h4" />
          ))}
        </div>
      </details>
      {attributions && <DocumentDisclosure document={attributions} headingLevel="h3" />}
    </div>
  );
}

function DocumentDisclosure({
  document,
  headingLevel,
}: {
  document: LegalDocument;
  headingLevel: "h3" | "h4";
}) {
  return (
    <details className="group/document min-w-0 rounded-xl border border-border-subtle">
      <summary className={summaryClass}>
        {document.title} <ChevronDown aria-hidden className="size-4 shrink-0 group-open/document:rotate-180" strokeWidth={1.5} />
      </summary>
      <div className="flex min-w-0 flex-col gap-4 px-3 pb-4">
        <p className="text-sm text-fg-secondary">Version {document.version}</p>
        <Link href={`/legal/${document.slug}`} className={linkClass} aria-label={`Open the public ${document.title} page`}>
          Open public page
        </Link>
        <LegalDocumentSections document={document} headingLevel={headingLevel} />
      </div>
    </details>
  );
}
