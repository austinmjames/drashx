import { compareRevisions } from "@/lib/revision-comparison";
/** Changes are marked with lines and spoken labels as well as color. */
export function WordingComparison({ before, after }: { before: string; after: string }) {
  const result = compareRevisions(before, after, "word");
  if (result.identical) return <p className="text-sm text-fg-secondary">This matches the current wording.</p>;
  return <p dir="auto" className="whitespace-pre-wrap wrap-anywhere">{result.segments.map((part, i) => part.op === "equal" ? <span key={i}>{part.text}</span> :
    part.op === "delete" ? <del key={i} className="text-status-error"><span className="sr-only">[removed] </span>{part.text}</del> : <ins key={i} className="text-status-confirm underline"><span className="sr-only">[added] </span>{part.text}</ins>)}</p>;
}
