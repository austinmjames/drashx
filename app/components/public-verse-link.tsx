"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { verseHref, verseReaderHref } from "@/lib/verse-link";

/** A link to a verse in the public reader. The page source holds only the clean chapter address (#823). */
export function PublicVerseLink({ slug, chapter, verse, end, className, children }: { slug: string; chapter: number; verse: number; end?: number; className?: string; children: ReactNode }) {
  const router = useRouter();
  return <Link href={verseHref(slug, chapter, verse)} prefetch={false} className={className}
    onNavigate={event => { event.preventDefault(); router.push(verseReaderHref(slug, chapter, verse, end)); }}>{children}</Link>;
}
