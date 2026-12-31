import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { textDirection } from "@/lib/project-tools";
import type { TermFinding } from "@/lib/term-check";
import type { PunctuationIssue } from "@/lib/translation-punctuation";
import type { TextCheck } from "@/lib/translation-text-check";
import { CheckFilter } from "./check-filter";
import { AllClear, PunctuationChecks, TextChecks, VerseLinks, type TextChecksPlace } from "./text-checks";
import { WordingComparison } from "./wording-comparison";

export type ChecksInput = {
  language: string; rules: number; terms: TermFinding[]; consistency: { term: string; renderings: { form: string; refs: string[] }[] }[];
  text: TextCheck; punctuation?: PunctuationIssue[];
  verses: { label: string; base: string; translation: string; edited: boolean }[];
};
const card = "grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4";
export function Section({ title, count, children }: { title: string; count: string; children: ReactNode }) {
  return <section className={card}><h2 className="flex flex-wrap items-baseline justify-between gap-2 text-lg font-semibold">{title}<span className="text-sm font-normal text-fg-secondary">{count}</span></h2>{children}</section>;
}
const note = "text-sm text-fg-secondary";
type RefHref = (ref: string) => string | null;
export function ChecksReport({ input, title, editorHref, place, verseHref = () => null, linkedHref = () => null }: { input: ChecksInput; title: string; editorHref: string; place: TextChecksPlace; /** A verse of this chapter, by its label. */ verseHref?: RefHref; /** A verse anywhere, as "Gen 1:3". */ linkedHref?: RefHref }) {
  const { verses } = input, term = (text: string, language = input.language) => <bdi lang={language} dir={textDirection(language)} className="font-semibold">{text}</bdi>;
  const problems = input.text.issues.reduce((total, item) => total + item.places.length, 0), untouched = verses.filter(verse => !verse.edited && verse.translation.trim()), edited = verses.filter(verse => verse.edited);
  const punctuation = input.punctuation ?? [], slips = punctuation.reduce((total, item) => total + item.places.length, 0);
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><p className={note}>Checks are advice. They never change your text.</p><Link className={actionButtonClass("tonal")} href={editorHref}>Open {title}</Link></div>
    <CheckFilter sections={[
      { id: "text", title: "Missing text", found: problems, node: <Section title="Missing text" count={n(problems, "verse")}>
        <TextChecks check={input.text} place={place} />
        {untouched.length > 0 && <p className={note}>{edited.length ? `Still using the base translation: ${untouched.length === 1 ? "verse" : "verses"} ${untouched.map(verse => verse.label).join(", ")}.` : "This chapter uses the base translation throughout."}</p>}
      </Section> },
      { id: "punctuation", title: "Spacing and punctuation", found: slips, node: <Section title="Spacing and punctuation" count={n(slips, "issue")}><PunctuationChecks issues={punctuation} edited={edited.length} place={place} /></Section> },
      { id: "terms", title: "Glossary and style guide", found: input.terms.length, node: <Section title="Glossary and style guide" count={n(input.terms.length, "term")}>
        {!input.rules ? <p className={note}>Add terms to the glossary or style guide to check them here.</p> : !input.terms.length ? <AllClear>No differences found in this chapter.</AllClear> :
          <ul className="grid gap-2">{input.terms.map(finding => <li key={`${finding.language}|${finding.term}`} className="min-w-0 wrap-anywhere">{term(finding.term, finding.language)}: expected <bdi>{finding.renderings.join(", ")}</bdi>
            <VerseLinks label={`Verses without the expected wording for ${finding.term}`} refs={finding.refs.map(ref => ({ name: ref, href: verseHref(ref), label: `${title}:${ref}` }))} max={200} /></li>)}</ul>}
      </Section> },
      { id: "linked", title: "Linked words across the project", found: input.consistency.length, node: <Section title="Linked words across the project" count={n(input.consistency.length, "term")}>
        {input.consistency.length ? <ul className="grid gap-3">{input.consistency.map(finding => <li key={finding.term} className="min-w-0 wrap-anywhere">{term(finding.term)} is translated in {finding.renderings.length} ways:
          <ul className="ps-4 text-sm">{finding.renderings.map(group => <li key={group.form}><bdi>{group.form}</bdi>
            <VerseLinks label={`${finding.term} as ${group.form}`} refs={group.refs.map(ref => ({ name: ref, href: linkedHref(ref), label: ref }))} /></li>)}</ul></li>)}</ul> :
          <p className={note}>Words you link in Word alignment are compared here. No differences found.</p>}
      </Section> },
      { id: "changes", title: "Your changes to the base translation", found: edited.length, node: <Section title="Your changes to the base translation" count={n(edited.length, "verse")}>
        {edited.length ? <ul className="divide-y divide-border-subtle">{edited.map(verse => <li key={verse.label}><details className="group"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">Verse {verse.label}<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" /></summary>
          <div className="pb-3">{verse.base ? <WordingComparison before={verse.base} after={verse.translation} /> : <p dir="auto" className="wrap-anywhere">{verse.translation}</p>}</div></details></li>)}</ul> : <p className={note}>No verses edited in this chapter.</p>}
      </Section> },
    ]} />
  </div>;
}
