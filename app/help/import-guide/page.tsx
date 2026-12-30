import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata } from "@/lib/public-page-metadata";
import type {Metadata} from "next";
import { Download } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
export const metadata: Metadata = publicMetadata("Import guide · DrashX", "Download the exact DrashX commentary and custom translation CSV templates and learn how to prepare verse-linked writing.", "/help/import-guide");
const fields=[
 ["book_osis, chapter, verse","Required. Exact case-sensitive canonical book code (Gen, Exod, 1Sam), and positive numbers in the source file’s selected numbering."],
 ["end_verse","Commentary only; optional later verse in the same chapter. Every intermediate verse must resolve unambiguously."],
 ["title","Optional for notes; required for callouts. Up to 200 characters."],
 ["commentary / translation","Required plain text, up to 20,000 characters. Hebrew, Greek, and other Unicode text is preserved."],
 ["kind","Commentary: lemma (default), note, or callout."],
 ["sort_order","Optional nonnegative integer for imported notes. Never reorders existing notes."],
 ["language","Translation only: en (English), or leave blank."],
 ["source_id","Optional stable identifier, recommended for repeat imports. 1–128 ASCII letters, digits, dots, colons, hyphens or underscores; start with a letter or digit."]
];
export default function ImportGuide(){
 return <main className={pageFrame()}><PageHeader title="Import guide" back={{href:"/help/user-guide",label:"Back to User Guide"}}/><p className="text-sm text-fg-secondary">Use the version 1 templates to prepare verse-by-verse commentary or custom English translation. The import preview, when available in Project Settings, validates a CSV without saving anything.</p>
 <div className="flex flex-wrap gap-2"><a href="/templates/commentary-v1.csv" download className={accountSecondaryButtonClass}><Download aria-hidden="true" className="size-4"/>Commentary template</a><a href="/templates/translation-v1.csv" download className={accountSecondaryButtonClass}><Download aria-hidden="true" className="size-4"/>Translation template</a><a href="/templates/import-readme-v1.md" download className={accountSecondaryButtonClass}><Download aria-hidden="true" className="size-4"/>README</a></div>
 <section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">Prepare the file</h2><ol className="list-decimal space-y-2 ps-5 text-sm"><li>Download the matching template and remove every synthetic example row. Keep the exact header names and order, including optional columns.</li><li>Save as UTF-8 CSV, not a workbook. Put fields with commas, newlines or quotes inside double quotes; double any embedded quotation marks. Do not include macros or formulas. Maximum 2 MiB or 10,000 data rows.</li><li>Choose the numbering used by the source file. Hebrew and Standard English numbering can differ. Missing or ambiguous references are errors, not silently remapped.</li><li>Use one row per note (several notes can share a verse), or one row per English translation verse. Rich text and footnotes are not supported in version 1; unsupported markers are rejected.</li></ol></section>
 <section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">USFM and USX files</h2><p className="text-sm">For translation, you can choose a USFM or USX file instead of a CSV. Each verse becomes one row. Footnotes, cross-references, headings and joined verses are left out, and the page lists them. Pick the numbering your file uses: most English Bible files use Standard English Bible numbering.</p></section>
 <section className="grid gap-1 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">Field definitions</h2><dl className="divide-y divide-border-subtle">{fields.map(([name,desc])=><div key={name} className="grid gap-1 py-2"><dt className="font-mono text-sm wrap-anywhere">{name}</dt><dd className="text-sm text-fg-secondary">{desc}</dd></div>)}</dl></section>
 <section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">Review and conflicts</h2><p className="text-sm">Choose the current target project, upload a CSV and review the row mappings. Identical entries are skipped, conflicts are identified and protected translations are never automatically replaced. Correct invalid rows and retry. Download an error report if necessary.</p><p className="text-sm text-fg-secondary">Preview makes no changes. When importing is enabled, confirm up to 1,000 ready rows per batch. Existing writing is never overwritten. Undo removes only unchanged imported rows, and a later edit, reply or footnote prevents it. Never publish or change source Scripture through an import.</p></section></main>;
}
