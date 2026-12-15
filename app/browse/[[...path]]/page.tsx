import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookOpen, Library } from "lucide-react";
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

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-8 overflow-x-clip px-4 py-8 md:px-6">
      <JsonLd value={breadcrumbsData(browseCrumbs(target))} />
      {book && <JsonLd value={bookData(book.title, here, book.languageCode)} />}
      {/* DS-GAP(G01): the library tree is not a shared primitive yet */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-secondary">
        {crumbs(target, library.religion).map((crumb, index, all) => (
          <span key={crumb.href} className="inline-flex items-center gap-2">
            {index === all.length - 1 ? (
              <span className="text-fg-primary">{crumb.label}</span>
            ) : (
              <Link href={crumb.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                {crumb.label}
              </Link>
            )}
            {index < all.length - 1 ? <span aria-hidden="true">/</span> : null}
          </span>
        ))}
      </nav>

      <header className="flex flex-col gap-3">
        <Library aria-hidden="true" strokeWidth={1.5} size={20} />
        <h1 className="font-display text-[28px] leading-[1.25] font-semibold text-balance">{title}</h1>
        {target.kind === "index" ? (
          <p className="max-w-2xl text-sm leading-6 text-fg-secondary">
            Open any book. Your library starts with the Tanakh, and you can add or hide what you read.
          </p>
        ) : null}
      </header>

      {target.kind === "index" && (
        <Link href={SECTION_INDEX} className="inline-flex min-h-11 w-fit items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
          Browse works by section
        </Link>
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
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[20px] leading-[1.35] font-semibold">Your library</h2>
        {outline.length === 0 ? (
          <p className="text-sm leading-6 text-fg-secondary">No loaded books are in your library yet.</p>
        ) : (
          <ul className="flex flex-col border-t border-border-subtle">
            {outline.map((group) => (
              <li key={group.id} className="border-b border-border-subtle">
                <Link
                  href={browsePath(group.path)}
                  className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                >
                  <span>
                    {categoryTitle(group.categorySlug, library.religion)}
                    {group.path.length > 1 ? ` · ${group.title}` : ""}
                  </span>
                  <span className="shrink-0 text-fg-secondary">
                    {group.comingSoon ? "Coming soon" : `${group.books.length}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[20px] leading-[1.35] font-semibold">All categories</h2>
        <ul className="flex flex-col gap-4">
          {rootCategories().map((category) => {
            const included = categoryIncluded(category.slug, library.religion, library.items);
            return (
              <li key={category.slug} className="flex flex-col gap-2 border-b border-border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col">
                  <Link
                    href={browsePath([category.slug])}
                    className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  >
                    {categoryTitle(category.slug, library.religion)}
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
      <ul className="flex flex-col border-t border-border-subtle">
        {children.map((child) => (
          <li key={child.slug} className="flex flex-col gap-2 border-b border-border-subtle py-2 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href={browsePath([category.slug, child.slug])}
              className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
            >
              {child.name}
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
      <ul className="flex flex-col gap-3">
        {category.books.map((slug) => {
          const book = findCatalogBook(slug);
          const included = bookIncluded(slug, library.religion, library.items);
          const parent = category.parentSlug;
          const href = parent ? browsePath([parent, category.slug, slug]) : browsePath([category.slug, slug]);
          return (
            <li key={slug} className="flex flex-col gap-2 border-b border-border-subtle pb-3 sm:flex-row sm:items-center sm:justify-between">
              <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium">
                <BookOpen aria-hidden="true" strokeWidth={1.5} size={16} className="shrink-0" />
                <span>{book?.title ?? slug}</span>
                {included ? null : (
                  <span className="text-[13px] font-normal text-fg-secondary">Not in your library</span>
                )}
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
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
          {chapters.map((number) => (
            <li key={number}>
              <Link
                href={readPath(bookSlug, number)}
                className="inline-flex min-h-11 w-full items-center justify-center rounded border border-border-control text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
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
