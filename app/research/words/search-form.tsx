import Form from "next/form";
import { ChevronDown } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import { FormSelectMenu } from "@/app/components/select-menu";
import { WORD_FILTERS, WORD_LANGUAGES, WORD_MATCHES, wordFilterLabel, wordFilterValues, type WordQuery } from "@/lib/word-search";

const input = "min-h-11 w-full min-w-0 rounded-lg border border-border-control bg-surface px-3 py-2 text-base text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";
const field = "grid min-w-0 content-start gap-1 text-sm font-medium";
export function WordSearchForm({ query, books, open }: { query: WordQuery; books: { value: string; label: string }[]; open: boolean }) {
  const values = wordFilterValues(query.language);
  return <Form action="/research/words" role="search" aria-label="Word search" className="grid min-w-0 gap-3">
    <div className="flex min-w-0 flex-wrap items-end gap-2">
      <label className={`${field} flex-[1_1_12rem]`}>Hebrew or Greek word<input className={input} type="search" name="word" dir="auto" maxLength={100} autoComplete="off" spellCheck={false} defaultValue={query.word} aria-describedby="word-help" /></label>
      <button className={actionButtonClass("primary")}>Search</button>
    </div>
    <p id="word-help" className="text-xs text-fg-secondary">Vowel points and accents are optional, such as <bdi lang="he" dir="rtl">חסד</bdi> or <bdi lang="grc">λογος</bdi>.</p>
    <div className={field}><span>Find by</span><FormSelectMenu fullWidth name="match" label="Find by" initial={query.match} options={WORD_MATCHES} /></div>
    <details className="group rounded-2xl bg-md-surface-container px-4" open={Object.keys(query.filters).length > 0 || Boolean(query.book) || open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">Book and grammar<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" /></summary>
      <div className="grid min-w-0 gap-3 pb-4 sm:grid-cols-2">
        <div className={field}><span>Language</span><FormSelectMenu fullWidth name="lang" label="Language" initial={query.language} options={WORD_LANGUAGES} /></div>
        <div className={field}><span>Book</span><FormSelectMenu fullWidth name="book" label="Book" initial={query.book ?? ""} options={[{ value: "", label: "All books" }, ...books]} /></div>
        {WORD_FILTERS.map(key => <div key={key} className={field}><span>{wordFilterLabel(key, query.language)}</span><FormSelectMenu fullWidth name={key} label={wordFilterLabel(key, query.language)} initial={query.filters[key] ?? ""} options={[{ value: "", label: "Any" }, ...values[key].map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))]} /></div>)}
        <p className="text-xs text-fg-secondary sm:col-span-2">To search by grammar alone, choose a book. After changing the language, search again to see its books and forms.</p>
      </div>
    </details>
  </Form>;
}
