import type { Metadata } from "next";
import { publicBooks } from "@/lib/scripture";
import { ResearchPanels } from "./research-panels";

export const metadata: Metadata = {
  title: "Research panels · DrashX",
  description: "Read two scripture chapters side by side, with optional linked chapter and verse.",
};

export default function ResearchPanelsPage() {
  const books = publicBooks().map((book) => ({ slug: book.slug, title: book.title, chapters: book.chapters }));
  return <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
    <header className="grid gap-2">
      <h1 className="text-2xl font-semibold">Research panels</h1>
      <p className="max-w-prose text-sm text-fg-secondary">Compare two chapters. When the panels are linked, moving to a chapter or verse moves the other panel to the same chapter and verse when that book has it.</p>
    </header>
    <ResearchPanels books={books} />
  </main>;
}
