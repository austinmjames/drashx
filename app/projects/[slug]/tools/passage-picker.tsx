"use client";
import { fieldClass as field } from "@/app/components/form-field";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectMenu } from "@/app/components/select-menu";

export type PickerBook = { slug: string; title: string; chapters: number };
/** The address holds the passage, so Back, reload and shared links return to it. */
export function PassagePicker({ books, book, chapter, verse, verses, keep }: { books: PickerBook[]; book: string; chapter?: number; verse?: string; verses?: string[]; /** Other choices in the address that stay when the passage changes. */ keep?: Record<string, string> }) {
  const router = useRouter(), path = usePathname(), [pending, start] = useTransition();
  const go = (query: Record<string, string>) => start(() => router.replace(`${path}?${new URLSearchParams({ ...keep, ...query })}`, { scroll: false }));
  const count = books.find(item => item.slug === book)?.chapters ?? 1;
  return <div role="group" aria-label="Choose a passage" aria-busy={pending} className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
    <div className={`${field} col-span-2`}><span>Book</span>
      <SelectMenu fullWidth label="Book" value={book} disabled={pending} options={books.map(item => ({ value: item.slug, label: item.title }))} onChange={value => go({ book: value })} /></div>
    {chapter !== undefined && <div className={field}><span>Chapter</span>
      <SelectMenu fullWidth label="Chapter" value={String(chapter)} disabled={pending} options={Array.from({ length: count }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} onChange={value => go({ book, chapter: value })} /></div>}
    {verses && verse && <div className={field}><span>Verse</span>
      <SelectMenu fullWidth label="Verse" value={verse} disabled={pending} options={verses.map(value => ({ value, label: value }))} onChange={value => go({ book, chapter: String(chapter), verse: value })} /></div>}
  </div>;
}
