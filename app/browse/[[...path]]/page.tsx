import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, ChevronRight, Layers, Library } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { JsonLd } from "@/app/components/json-ld";
import { bookData, browseCrumbs, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { browsePath, categoryHasText, childCategories, readPath, resolveBrowsePath, rootCategories } from "@/lib/library";
import { SECTION_INDEX } from "@/lib/section-reader";
import { findCatalogBook } from "@/lib/scripture";

const group = "divide-y divide-border-strong rounded-2xl bg-md-surface-container p-1.5";
const rowLink = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
type Params = { params: Promise<{ path?: string[] }> };
type Target = Exclude<ReturnType<typeof resolveBrowsePath>, { kind: "missing" }>;

function titleFor(target: Target): string {
  if (target.kind === "index") return "Browse texts";
  if (target.kind === "category") return target.category.name;
  if (target.kind === "subcategory") return target.subcategory.name;
  return target.book.title;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { path } = await params;
  const target = resolveBrowsePath(path);
  if (target.kind === "missing") notFound();
  const title = titleFor(target);
  const chapter = target.kind === "book" ? chapterSeo(target.book.slug, 1) : null;
  return publicMetadata(
    `${title} | DrashX`,
    target.kind === "index" ? "Browse the Hebrew Tanakh and Greek New Testament by book and chapter."
      : target.kind === "book" ? `Browse the chapters of ${title} and read alongside an English translation.`
      : `Browse books in ${title} on DrashX.`,
    browseCrumbs(target).at(-1)!.path,
    chapter?.image,
    chapter ? `${chapter.heading} reading preview` : undefined,
  );
}

export default async function BrowsePage({ params }: Params) {
  const { path } = await params;
  const target = resolveBrowsePath(path);
  if (target.kind === "missing") notFound();
  const trail = browseCrumbs(target);
  const parent = trail.at(-2);
  const here = trail.at(-1)!.path;
  const book = target.kind === "book" ? findCatalogBook(target.book.slug) : null;

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-6 px-4 py-8 md:px-6">
      <JsonLd value={breadcrumbsData(trail)} />
      {book && <JsonLd value={bookData(book.title, here, book.languageCode)} />}
      {parent && <nav aria-label="Breadcrumb">
        <Link href={parent.path} className={`${accountSecondaryButtonClass} max-w-full md:hidden`}>
          <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 truncate">{parent.name}</span>
        </Link>
        <ol className="hidden flex-wrap items-center gap-1 text-sm text-fg-secondary md:flex">
          {trail.map(({ path, name }, index) => <li key={path} className="inline-flex max-w-full items-center gap-1">
            {index > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0" />}
            {path === here ? <span aria-current="page" className="text-fg-primary">{name}</span>
              : <Link href={path} className={rowLink}>{name}</Link>}
          </li>)}
        </ol>
      </nav>}
      <header className="grid gap-3">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-md-secondary-container text-md-on-secondary-container"><Library aria-hidden="true" strokeWidth={1.5} className="size-6" /></span>
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold text-balance">{titleFor(target)}</h1>
        {target.kind === "index" && <p className="text-sm leading-6 text-fg-secondary">Choose a collection, book, and chapter to start reading.</p>}
      </header>
      {target.kind === "index" && <BrowseRows label="Collections" items={[
        ...rootCategories().filter(({ slug }) => categoryHasText(slug)).map(({ slug, name }) => ({ href: browsePath([slug]), name })),
        { href: SECTION_INDEX, name: "Works by section" },
      ]} />}
      {target.kind === "category" && <BrowseRows label="Subcategories" items={childCategories(target.category.slug)
        .filter(({ slug }) => categoryHasText(slug))
        .map(({ slug, name }) => ({ href: browsePath([target.category.slug, slug]), name }))} />}
      {target.kind === "subcategory" && <BrowseRows label="Books" books items={target.subcategory.books
        .flatMap((slug) => {
          const entry = findCatalogBook(slug);
          return entry ? [{ href: browsePath([target.category.slug, target.subcategory.slug, slug]), name: entry.title }] : [];
        })} />}
      {target.kind === "book" && (book?.chapters.length ? (
        <ol aria-label="Chapters" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 rounded-2xl bg-md-surface-container p-2">
          {book.chapters.map((number) => <li key={number}>
            <Link href={readPath(book.slug, number)}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border-control bg-surface text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
              <span className="sr-only">{book.title} </span>{number}
            </Link>
          </li>)}
        </ol>
      ) : <p className="text-sm text-fg-secondary">No chapters are available yet.</p>)}
    </main>
  );
}

function BrowseRows({ label, items, books = false }: { label: string; items: { href: string; name: string }[]; books?: boolean }) {
  const Icon = books ? BookOpen : Layers;
  if (!items.length) return <p className="text-sm text-fg-secondary">No texts are available here yet.</p>;
  return <ul aria-label={label} className={group}>
    {items.map(({ href, name }) => <li key={href}>
      <Link href={href} className={rowLink}>
        <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
      </Link>
    </li>)}
  </ul>;
}
