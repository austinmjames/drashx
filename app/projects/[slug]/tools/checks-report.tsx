import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { StatusNotice } from "@/app/components/status-notice";
import { textDirection } from "@/lib/project-tools";
import type { TermFinding } from "@/lib/term-check";
import { WordingComparison } from "./wording-comparison";

export type ChecksInput = {
  language: string; rules: number; terms: TermFinding[]; consistency: { term: string; renderings: { form: string; refs: string[] }[] }[];
  verses: { label: string; original: boolean; base: string; translation: string; edited: boolean }[];
};
const card = "grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4";
function Section({ title, count, children }: { title: string; count: string; children: ReactNode }) {
  return <section className={card}><h2 className="flex flex-wrap items-baseline justify-between gap-2 text-lg font-semibold">{title}<span className="text-sm font-normal text-fg-secondary">{count}</span></h2>{children}</section>;
}
const note = "text-sm text-fg-secondary";
export function ChecksReport({ input, title, editorHref }: { input: ChecksInput; title: string; editorHref: string }) {
  const { verses } = input, term = (text: string, language = input.language) => <bdi lang={language} dir={textDirection(language)} className="font-semibold">{text}</bdi>;
  const missing = verses.filter(verse => verse.original && !verse.translation.trim()), untouched = verses.filter(verse => !verse.edited && verse.translation.trim()), edited = verses.filter(verse => verse.edited);
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><p className={note}>Checks are advice. They never change your text.</p><Link className={actionButtonClass("tonal")} href={editorHref}>Open {title}</Link></div>
    <Section title="Missing text" count={n(missing.length, "verse")}>
      {missing.length ? <StatusNotice tone="warning">No translation in {missing.length === 1 ? "verse" : "verses"} {missing.map(verse => verse.label).join(", ")}.</StatusNotice> : <p className={note}>Every verse with original text has a translation.</p>}
      {untouched.length > 0 && <p className={note}>{edited.length ? `Still using the base translation: ${untouched.length === 1 ? "verse" : "verses"} ${untouched.map(verse => verse.label).join(", ")}.` : "This chapter uses the base translation throughout."}</p>}
    </Section>
    <Section title="Glossary and style guide" count={n(input.terms.length, "term")}>
      {!input.rules ? <p className={note}>Add terms to the glossary or style guide to check them here.</p> : !input.terms.length ? <p className={note}>No differences found in this chapter.</p> :
        <ul className="grid gap-2">{input.terms.map(finding => <li key={`${finding.language}|${finding.term}`} className="wrap-anywhere">{term(finding.term, finding.language)}: expected <bdi>{finding.renderings.join(", ")}</bdi> <span className={note}>in {finding.refs.length === 1 ? "verse" : "verses"} {finding.refs.join(", ")}</span></li>)}</ul>}
    </Section>
    <Section title="Linked words across the project" count={n(input.consistency.length, "term")}>
      {input.consistency.length ? <ul className="grid gap-3">{input.consistency.map(finding => <li key={finding.term} className="wrap-anywhere">{term(finding.term)} is translated in {finding.renderings.length} ways:
        <ul className="ps-4 text-sm">{finding.renderings.map(group => <li key={group.form}><bdi>{group.form}</bdi> <span className="text-fg-secondary">({group.refs.slice(0, 8).join(", ")}{group.refs.length > 8 ? `, and ${group.refs.length - 8} more` : ""})</span></li>)}</ul></li>)}</ul> :
        <p className={note}>Words you link in Word alignment are compared here. No differences found.</p>}
    </Section>
    <Section title="Your changes to the base translation" count={n(edited.length, "verse")}>
      {edited.length ? <ul className="divide-y divide-border-subtle">{edited.map(verse => <li key={verse.label}><details className="group"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">Verse {verse.label}<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" /></summary>
        <div className="pb-3">{verse.base ? <WordingComparison before={verse.base} after={verse.translation} /> : <p dir="auto" className="wrap-anywhere">{verse.translation}</p>}</div></details></li>)}</ul> : <p className={note}>No verses edited in this chapter.</p>}
    </Section>
  </div>;
}
