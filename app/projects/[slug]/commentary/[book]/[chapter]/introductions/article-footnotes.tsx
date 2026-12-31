import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { FootnoteText } from "@/app/components/footnote-text";
import { articleFootnoteId } from "./article-prose";

/** The numbered notes under an article. Following a number in the text opens them; the number here goes back. */
export function ArticleFootnotes({ notes }: { notes: { number: number; body: string }[] }) {
  if (!notes.length) return null;
  return <details><DisclosureSummary>Footnotes ({notes.length})</DisclosureSummary>
    <ol className="mt-2 grid gap-2">{notes.map(note => <li key={note.number} id={articleFootnoteId(note.number)} className="scroll-mt-24 whitespace-pre-wrap text-sm target:bg-md-surface-high">
      <a href={`#${articleFootnoteId(note.number)}-text`} aria-label={`Back to footnote ${note.number} in the text`} className="me-2 font-mono text-md-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring">{`{${note.number}}`}</a><FootnoteText body={note.body}/></li>)}</ol>
  </details>;
}
