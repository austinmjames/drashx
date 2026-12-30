import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { Question } from "@/lib/guides";

/** Questions that open one at a time or together. Answers are in the page before anyone opens them. */
export function QuestionList({ questions }: { questions: readonly Question[] }) {
  return <div className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
    {questions.map(({ question, answer, link }) => <details key={question} className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 py-2 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 wrap-anywhere">{question}</span><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-fg-secondary group-open:rotate-180" />
      </summary>
      <p className="max-w-prose wrap-anywhere px-3 pt-1 pb-4 text-sm leading-6 text-fg-secondary">{answer}{link && <> <Link href={link.href} prefetch={false} className="text-fg-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{link.label}</Link></>}</p>
    </details>)}
  </div>;
}
