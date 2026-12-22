import { PageBackLink, pageTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadAccountShell } from "@/lib/account-shell";
import { traditions, traditionForNaming, traditionView, type TraditionView } from "@/lib/tradition-browse";
import { notFound } from "next/navigation";
import { BookOpen, ChevronRight, Layers, Library } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { JsonLd } from "@/app/components/json-ld";
import { bookData, bookSeo, traditionBookSeo, relatedBooks, browseCrumbs, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { browsePath, categoryHasText, childCategories, readPath, resolveBrowsePath } from "@/lib/library";
import { SECTION_INDEX } from "@/lib/section-reader";
import { findCatalogBook } from "@/lib/scripture";

const group = "divide-y divide-border-strong rounded-2xl bg-md-surface-container p-1.5";
const rowLink = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
type Params = { params: Promise<{ path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
type Target = Exclude<ReturnType<typeof resolveBrowsePath>, { kind: "missing" }>;

function titleFor(target: Target): string {
  if (target.kind === "index") return "Browse texts";
  if (target.kind === "category") return target.category.name;
  if (target.kind === "subcategory") return target.subcategory.name;
  return target.book.title;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { path } = await params;
  const byTradition = path && traditionView(path);
  if (byTradition) {
    const seo = traditionBookSeo(byTradition);
    if (seo) {
      const chapter=chapterSeo(seo.book.slug,seo.book.chapters[0]);
      return publicMetadata(seo.title,seo.description,seo.canonical,chapter?.image,chapter?.heading);
    }
    const last = byTradition.trail.at(-1)!;
    return publicMetadata(`${byTradition.title} | DrashX`, `Browse ${byTradition.title} in ${byTradition.tradition.title} on DrashX.`, browsePath(last.path));
  }
  const target = resolveBrowsePath(path);
  if (target.kind === "missing") notFound();
  const title = titleFor(target);
  const seo = target.kind === "book" ? bookSeo(target.book.slug) : null;
  const chapter = seo ? chapterSeo(seo.book.slug, seo.book.chapters[0]) : null;
  return publicMetadata(
    seo?.title ?? `${title} | DrashX`,
    seo?.description ?? (target.kind === "index" ? "Browse the Hebrew Tanakh and Greek New Testament by book and chapter."
      : target.kind === "book" ? `Browse the chapters of ${title} and read alongside an English translation.`
      : `Browse books in ${title} on DrashX.`),
    browseCrumbs(target).at(-1)!.path,
    chapter?.image,
    chapter ? `${chapter.heading} reading preview` : undefined,
  );
}

export default async function BrowsePage({ params, searchParams }: Params) {
  const { path } = await params;
  const byTradition = path && traditionView(path);
  if (byTradition) return <TraditionPage view={byTradition}/>;
  const target = resolveBrowsePath(path);
  if (target.kind === "missing") notFound();
  const trail = browseCrumbs(target);
  const parent = trail.at(-2);
  const here = trail.at(-1)!.path;
  const seo = target.kind === "book" ? bookSeo(target.book.slug) : null;
  const book = seo?.book;
  const related = book ? relatedBooks(book.slug) : [];

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-6 px-4 py-8 md:px-6">
      <JsonLd value={breadcrumbsData(trail)} />
      {book && <JsonLd value={bookData(book.title, here, book.languageCode)} />}
      {target.kind === "book" ? <PublicBreadcrumbs trail={trail} /> : parent && <nav aria-label="Breadcrumb" className="hidden md:block">
        <ol className="hidden flex-wrap items-center gap-1 text-sm text-fg-secondary md:flex">
          {trail.map(({ path, name }, index) => <li key={path} className="inline-flex max-w-full items-center gap-1">
            {index > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />}
            {path === here ? <span aria-current="page" className="text-fg-primary">{name}</span>
              : <Link href={path} className={rowLink}>{name}</Link>}
          </li>)}
        </ol>
      </nav>}
      <header className="grid gap-3">
        <div className={pageTitleRowClass}>
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {target.kind !== "book" && parent && <PageBackLink href={parent.path} label={`Back to ${parent.name}`} className="-ms-2 md:hidden" />}
            <Library aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary" />
            <h1 className="min-w-0 font-display text-[28px] leading-[1.25] font-semibold text-balance">{titleFor(target)}</h1>
          </div>
          {target.kind === "index" && <Link href={SECTION_INDEX} aria-label="Works by section" title="Works by section"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-sm font-medium text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            <Layers aria-hidden="true" className="size-4 shrink-0" />
            <span className="hidden sm:inline">Works by section</span>
          </Link>}
        </div>
        {seo?.intro && <p className="max-w-prose text-sm leading-6 text-fg-secondary">{seo.intro}</p>}
        {seo && <p className="text-sm text-fg-secondary">{seo.original} and English · {seo.translation}</p>}
        {target.kind === "index" && <p className="text-sm leading-6 text-fg-secondary">Browse collections by religion. Shared books open the same text.</p>}
      </header>
      {target.kind === "index" && <Suspense fallback={<BrowseRows label="Religions" items={traditionLinks} />}>
        <TraditionIndex searchParams={searchParams} />
      </Suspense>}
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
      {related.length > 0 && <section aria-labelledby="related-books" className="grid gap-2">
        <h2 id="related-books" className="text-lg font-medium">Related books</h2>
        <BrowseRows label="Related books" books items={related} />
      </section>}
    </main>
  );
}

const traditionLinks = traditions.map(tradition => ({ href: browsePath([tradition.id]), name: tradition.title }));

async function TraditionIndex({searchParams}: Pick<Params, "searchParams">) {
  const showAll = (await searchParams).tradition === "all";
  const preferred = showAll ? null : traditionForNaming((await loadAccountShell()).readerNaming);
  const view = preferred ? traditionView([preferred]) : null;
  return <>
    {view ? <>
      <TraditionFilter active={view.tradition.id} />
      <BrowseRows label={`${view.title} collections`} items={view.options.map(option => ({href: browsePath(option.path), name: option.label}))} />
    </> : <BrowseRows label="Religions" items={traditionLinks} />}
  </>;
}

function TraditionFilter({active}: {active: string}) {
  return <nav aria-label="Filter by religion" className="flex flex-wrap gap-2">
    {[{href: "/browse?tradition=all", name: "All religions"}, ...traditionLinks].map(item => {
      const selected = item.href === browsePath([active]);
      return <Link key={item.href} href={item.href} aria-current={selected ? "true" : undefined}
        className={`${accountSecondaryButtonClass} min-h-11 aria-[current=true]:bg-md-primary-container aria-[current=true]:text-md-on-primary-container`}>{item.name}</Link>;
    })}
  </nav>;
}

function TraditionPage({view}: {view: TraditionView}) {
  const seo = traditionBookSeo(view);
  const trail = seo?.trail ?? [{ name: "Browse texts", path: "/browse?tradition=all" }, ...view.trail.map(step => ({name: step.label, path: browsePath(step.path)}))];
  const book = seo?.book;
  const parent = trail.at(-2);
  return <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-5 px-4 py-8 md:px-6">
    {seo && <JsonLd value={breadcrumbsData(trail)} />}
    {seo && <JsonLd value={bookData(seo.book.title, seo.canonical, seo.book.languageCode)} />}
    {seo ? <PublicBreadcrumbs trail={trail}/> : <nav aria-label="Breadcrumb" className="hidden md:block">
      <ol className="hidden flex-wrap items-center gap-1 text-sm text-fg-secondary md:flex">
        {trail.map(({name,path}, index) => <li key={path} className="inline-flex max-w-full items-center gap-1">
          {index > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180"/>}
          {index === trail.length - 1 ? <span aria-current="page">{name}</span> : <Link href={path} className={rowLink}>{name}</Link>}
        </li>)}
      </ol>
    </nav>}
    <div className={pageTitleRowClass}>
      <div className="flex min-w-0 flex-1 items-center gap-1">
        {!seo && parent && <PageBackLink href={parent.path} label={`Back to ${parent.name}`} className="-ms-2 md:hidden" />}
        <Library aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary" />
        <h1 className="min-w-0 font-display text-[28px] leading-[1.25] font-semibold text-balance">{view.title}</h1>
      </div>
    </div>
    {seo?.intro && <p className="max-w-prose text-sm leading-6 text-fg-secondary">{seo.intro}</p>}
    {seo && <p className="text-sm text-fg-secondary">{seo.original} and English · {seo.translation}</p>}
    <TraditionFilter active={view.tradition.id} />
    {book ? <ol aria-label="Chapters" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 rounded-2xl bg-md-surface-container p-2">
      {book.chapters.map(number => <li key={number}>
        <Link href={readPath(book.slug, number)}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border-control bg-surface text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
          <span className="sr-only">{view.title} chapter </span>{number}
        </Link>
      </li>)}
    </ol> : <BrowseRows label={view.options.every(option => option.book) ? "Books" : "Collections and books"}
      books={view.options.every(option => option.book)}
      items={view.options.filter(option => !option.book || findCatalogBook(option.book.slug)?.chapters.length)
        .map(option => ({href: browsePath(option.path), name: option.label}))} />}
    {seo && seo.related.length > 0 && <section aria-labelledby="related-tradition-books" className="grid gap-2">
      <h2 id="related-tradition-books" className="text-lg font-medium">Related books</h2>
      <BrowseRows label="Related books" books items={seo.related} />
    </section>}
  </main>;
}

function BrowseRows({ label, items, books = false }: { label: string; items: { href: string; name: string }[]; books?: boolean }) {
  const Icon = books ? BookOpen : Layers;
  if (!items.length) return <p className="text-sm text-fg-secondary">No texts are available here yet.</p>;
  return <ul aria-label={label} className={group}>
    {items.map(({ href, name }) => <li key={href}>
      <Link href={href} className={rowLink}>
        <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" />
      </Link>
    </li>)}
  </ul>;
}
