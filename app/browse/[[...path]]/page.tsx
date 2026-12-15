import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, BookOpen, ChevronRight, Compass, Layers, Library, LibraryBig } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { JsonLd } from "@/app/components/json-ld";
import { bookData, browseCrumbs, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { LibraryReset } from "@/app/components/library-reset";
import { LibraryToggle } from "@/app/components/library-toggle";
import {
  bookIncluded,
  browsePath,
  categoryHasText,
  categoryIncluded,
  categoryTitle,
  childCategories,
  libraryOutline,
  readPath,
  resolveBrowsePath,
  rootCategories,
  type BrowseTarget,
  type FlatCategory,
} from "@/lib/library";
import { currentLibrary } from "@/lib/library-session";
import { SECTION_INDEX } from "@/lib/section-reader";
import { findCatalogBook } from "@/lib/scripture";
import LoadingBrowse from "./loading";

const group = "overflow-hidden rounded-2xl border border-border-strong bg-surface-elevated divide-y divide-border-strong";
const rowLink = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}): Promise<Metadata> {
  const { path } = await params;
  const target = resolveBrowsePath(path);
  if (target.kind === "missing") notFound();
  const title = target.kind === "index" ? "Book browser" : browseTitle(target, null);
  const chapter = target.kind === "book" ? chapterSeo(target.book.slug, 1) : null;
  return publicMetadata(
    `${title} | DrashX`,
    target.kind === "index" ? "Browse the Hebrew Tanakh and Greek New Testament by book and chapter."
      : target.kind === "book" ? `Browse the chapters of ${title} and read alongside an English translation.`
      : `Browse books in ${title} on DrashX.`,
    currentPath(target),
    chapter?.image,
    chapter ? `${chapter.heading} reading preview` : undefined,
  );
}

export default async function BrowsePage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (resolveBrowsePath(path).kind === "missing") notFound();
  return (
    <Suspense fallback={<LoadingBrowse />}>
      <Browse params={params} />
    </Suspense>
  );
}

async function Browse({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const target = resolveBrowsePath(path);
  if (target.kind === "missing") notFound();
  const library = await currentLibrary();
  const title = browseTitle(target, library.religion);
  const here = currentPath(target);
  const book = target.kind === "book" ? findCatalogBook(target.book.slug) : null;
  const trail = crumbs(target, library.religion);
  const parent = trail.at(-2);

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-8 overflow-x-clip px-4 py-8 md:px-6">
      <JsonLd value={breadcrumbsData(browseCrumbs(target))} />
      {book && <JsonLd value={bookData(book.title, here, book.languageCode)} />}
      {parent && (
        <nav aria-label="Breadcrumb">
          <Link href={parent.href} className={`${accountSecondaryButtonClass} max-w-full md:hidden`}>
            <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{parent.label}</span>
          </Link>
          <ol className="hidden flex-wrap items-center gap-1 text-sm text-fg-secondary md:flex">
            {trail.map((crumb, index) => (
              <li key={crumb.href} className="inline-flex max-w-full items-center gap-1">
                {index > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0" />}
                {crumb.href === here ? (
                  <span aria-current="page" className="text-fg-primary">{crumb.label}</span>
                ) : (
                  <Link href={crumb.href} className={rowLink}>{crumb.label}</Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      <header className="flex flex-col gap-3">
        <Library aria-hidden="true" strokeWidth={1.5} className="size-7" />
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold text-balance">{title}</h1>
        {target.kind === "index" ? (
          <p className="max-w-2xl text-sm leading-6 text-fg-secondary">
            Open any book. Your library starts with the Tanakh, and you can add or hide what you read.
          </p>
        ) : null}
      </header>

      {target.kind === "index" && (
        <nav aria-label="Library sections" className="flex flex-wrap gap-2 rounded-[1.5rem] border border-border-strong bg-surface-elevated p-2">
          <a className={accountSecondaryButtonClass} href="#your-library"><LibraryBig aria-hidden="true" className="size-4" /> Your library</a>
          <a className={accountSecondaryButtonClass} href="#all-categories"><Compass aria-hidden="true" className="size-4" /> All categories</a>
          <Link className={accountSecondaryButtonClass} href={SECTION_INDEX}><Layers aria-hidden="true" className="size-4" /> Works by section</Link>
        </nav>
      )}

      {library.offer ? <LibraryReset religion={library.offer} /> : null}

      {target.kind === "index" ? <Index library={library} /> : null}
      {target.kind === "category" ? (
        <CategoryView category={target.category} library={library} returnPath={here} />
      ) : null}
      {target.kind === "subcategory" ? (
        <BookList
          category={target.subcategory}
          library={library}
          returnPath={here}
        />
      ) : null}
      {target.kind === "book" ? (
        <BookChapters
          bookSlug={target.book.slug}
          bookTitle={target.book.title}
          included={bookIncluded(target.book.slug, library.religion, library.items)}
          signedIn={library.signedIn}
          returnPath={here}
        />
      ) : null}
    </main>
  );
}

function Index({
  library,
}: {
  library: Awaited<ReturnType<typeof currentLibrary>>;
}) {
  const outline = libraryOutline(library.religion, library.items);
  return (
    <div className="flex flex-col gap-10">
      <section id="your-library" className="flex scroll-mt-40 flex-col gap-3">
        <h2 className="font-display text-[20px] leading-[1.35] font-semibold">Your library</h2>
        {outline.length === 0 ? (
          <p className="text-sm leading-6 text-fg-secondary">No loaded books are in your library yet.</p>
        ) : (
          <ul className={group}>
            {outline.map((group) => (
              <li key={group.id} className="px-2">
                <Link
                  href={browsePath(group.path)}
                  className={rowLink}
                >
                  <LibraryBig aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {categoryTitle(group.categorySlug, library.religion)}
                    {group.path.length > 1 ? ` · ${group.title}` : ""}
                  </span>
                  <span className="shrink-0 text-fg-secondary">
                    {group.comingSoon ? "Coming soon" : `${group.books.length}`}
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="all-categories" className="flex scroll-mt-40 flex-col gap-3">
        <h2 className="font-display text-[20px] leading-[1.35] font-semibold">All categories</h2>
        <ul className={group}>
          {rootCategories().map((category) => {
            const included = categoryIncluded(category.slug, library.religion, library.items);
            return (
              <li key={category.slug} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 p-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link
                    href={browsePath([category.slug])}
                    className={rowLink}
                  >
                    <Layers aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 wrap-anywhere">{categoryTitle(category.slug, library.religion)}</span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
                  </Link>
                  {categoryHasText(category.slug) ? null : (
                    <p className="text-[13px] leading-[1.5] text-fg-secondary">Coming soon</p>
                  )}
                </div>
                <LibraryToggle
                  target="category"
                  slug={category.slug}
                  included={included}
                  signedIn={library.signedIn}
                  returnPath="/browse"
                />
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function CategoryView({
  category,
  library,
  returnPath,
}: {
  category: FlatCategory;
  library: Awaited<ReturnType<typeof currentLibrary>>;
  returnPath: string;
}) {
  const children = childCategories(category.slug);
  const included = categoryIncluded(category.slug, library.religion, library.items);
  if (children.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm leading-6 text-fg-secondary">Coming soon</p>
        <LibraryToggle
          target="category"
          slug={category.slug}
          included={included}
          signedIn={library.signedIn}
          returnPath={returnPath}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <LibraryToggle
        target="category"
        slug={category.slug}
        included={included}
        signedIn={library.signedIn}
        returnPath={returnPath}
      />
      <ul className={group}>
        {children.map((child) => (
          <li key={child.slug} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 p-2">
            <Link
              href={browsePath([category.slug, child.slug])}
              className={`${rowLink} flex-1`}
            >
              <Layers aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 wrap-anywhere">{child.name}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
            </Link>
            <LibraryToggle
              target="category"
              slug={child.slug}
              included={categoryIncluded(child.slug, library.religion, library.items)}
              signedIn={library.signedIn}
              returnPath={returnPath}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function BookList({
  category,
  library,
  returnPath,
}: {
  category: FlatCategory;
  library: Awaited<ReturnType<typeof currentLibrary>>;
  returnPath: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      <LibraryToggle
        target="category"
        slug={category.slug}
        included={categoryIncluded(category.slug, library.religion, library.items)}
        signedIn={library.signedIn}
        returnPath={returnPath}
      />
      <ul className={group}>
        {category.books.map((slug) => {
          const book = findCatalogBook(slug);
          const included = bookIncluded(slug, library.religion, library.items);
          const parent = category.parentSlug;
          const href = parent ? browsePath([parent, category.slug, slug]) : browsePath([category.slug, slug]);
          return (
            <li key={slug} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 p-2">
              <Link href={href} className={`${rowLink} flex-1`}>
                <BookOpen aria-hidden="true" strokeWidth={1.5} size={16} className="shrink-0" />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {book?.title ?? slug}
                  {!included && <span className="block text-xs font-normal text-fg-secondary-elevated">Not in your library</span>}
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
              </Link>
              <LibraryToggle
                target="book"
                slug={slug}
                included={included}
                signedIn={library.signedIn}
                returnPath={returnPath}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BookChapters({
  bookSlug,
  bookTitle,
  included,
  signedIn,
  returnPath,
}: {
  bookSlug: string;
  bookTitle: string;
  included: boolean;
  signedIn: boolean;
  returnPath: string;
}) {
  const book = findCatalogBook(bookSlug);
  const chapters = book?.chapters ?? [];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {included ? null : <p className="text-sm text-fg-secondary">Not in your library</p>}
        <LibraryToggle
          target="book"
          slug={bookSlug}
          included={included}
          signedIn={signedIn}
          returnPath={returnPath}
        />
      </div>
      {chapters.length === 0 ? (
        <p className="text-sm leading-6 text-fg-secondary">Coming soon</p>
      ) : (
        <ol aria-label="Chapters" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 rounded-2xl border border-border-strong bg-surface-elevated p-2">
          {chapters.map((number) => (
            <li key={number}>
              <Link
                href={readPath(bookSlug, number)}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border-control bg-surface text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
              >
                <span className="sr-only">{bookTitle} </span>
                {number}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function browseTitle(target: BrowseTarget, religion: Awaited<ReturnType<typeof currentLibrary>>["religion"]): string {
  if (target.kind === "index" || target.kind === "missing") return "Library";
  if (target.kind === "category") return categoryTitle(target.category.slug, religion);
  if (target.kind === "subcategory") return target.subcategory.name;
  return target.book.title;
}

function currentPath(target: BrowseTarget): string {
  if (target.kind === "index" || target.kind === "missing") return "/browse";
  if (target.kind === "category") return browsePath([target.category.slug]);
  if (target.kind === "subcategory") return browsePath([target.category.slug, target.subcategory.slug]);
  return browsePath([target.category.slug, target.subcategory.slug, target.book.slug]);
}

function crumbs(
  target: BrowseTarget,
  religion: Awaited<ReturnType<typeof currentLibrary>>["religion"],
): { href: string; label: string }[] {
  const index = { href: "/browse", label: "Library" };
  if (target.kind === "index" || target.kind === "missing") return [index];
  const category = {
    href: browsePath([target.category.slug]),
    label: categoryTitle(target.category.slug, religion),
  };
  if (target.kind === "category") return [index, category];
  const subcategory = {
    href: browsePath([target.category.slug, target.subcategory.slug]),
    label: target.subcategory.name,
  };
  if (target.kind === "subcategory") return [index, category, subcategory];
  return [
    index,
    category,
    subcategory,
    {
      href: browsePath([target.category.slug, target.subcategory.slug, target.book.slug]),
      label: target.book.title,
    },
  ];
}
