import {countFeatureUse} from "@/lib/feature-use-server";
import { QuranSurahBrowser } from "@/app/components/quran-surah-browser";
import { EmptyState } from "@/app/components/empty-state";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader, pageTitleClass } from "@/app/components/page-header";
import { actionButtonClass } from "@/app/components/action-button";
import { expansionBrowseReligions, expansionReligionForCollection } from "@/lib/browse-expansion-religions";
import { PageBackLink } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BrowseTraditionDefault,ReligionSelector,type BrowseReligion } from "./browse-tradition-default";
import { currentReaderProjects } from "@/lib/reader-projects";
import { currentProjectResume,projectResumeCookie } from "@/lib/project-resume";
import { currentUser } from "@/lib/supabase/server";
import { projectBrowseTraditions } from "@/lib/project-browse-tradition-server";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { ownTradition } from "@/lib/timeline-religion-server";
import { traditions, traditionView, type TraditionView } from "@/lib/tradition-browse";
import { notFound } from "next/navigation";
import { BookOpen, ChevronRight, Layers } from "lucide-react";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { JsonLd } from "@/app/components/json-ld";
import { browseStaticPaths, bookData, bookSeo, traditionBookSeo, relatedBooks, browseCrumbs, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { browsePath, categoryBySlug, categoryHasText, childCategories, readPath, resolveBrowsePath } from "@/lib/library";
import { SECTION_INDEX,listSectionTraditionWorks,sectionReaderHref } from "@/lib/section-reader";
import { findCatalogBook } from "@/lib/scripture";
import { researchLinksFor } from "@/lib/indexable-research";
import {hadeethEncAvailable,hadeethEncPath,hadeethEncTitle} from "@/lib/hadeethenc-catalog";

const group = "divide-y divide-border-strong rounded-2xl bg-md-surface-container p-1.5";
const rowLink = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
type Params = { params: Promise<{ path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
type Target = Exclude<ReturnType<typeof resolveBrowsePath>, { kind: "missing" }>;

// Every page is built by name. Without this, all of them share one loading shell, and a crawler
// can be given the title and canonical address of a different page (#822).
export function generateStaticParams() {
  return browseStaticPaths().map(path => ({ path }));
}

// Known pages are ready-made, so there is no loading screen. An unknown address is looked up before anything is sent.
export const instant = false;

function titleFor(target: Target): string {
  if (target.kind === "index") return "Books";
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
    seo?.description ?? (target.kind === "index" ? "Browse sacred texts, including the Hebrew Bible, New Testament, Quran and Book of Mormon, by collection and passage."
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
  const expansionReligion = target.kind !== "index" ? expansionReligionForCollection(target.category.slug) : undefined;
  if (expansionReligion) trail.splice(1,0,{name:expansionReligion.label,path:"/browse?tradition="+expansionReligion.id});
  const parent = trail.at(-2);
  const here = trail.at(-1)!.path;
  const seo = target.kind === "book" ? bookSeo(target.book.slug) : null;
  const book = seo?.book;
  const related = book ? relatedBooks(book.slug) : [];
  const research = book ? researchLinksFor(book.slug) : [];

  return (
    <main className={pageFrame()}>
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
        {target.kind==="index" ? <BooksHeader/> : <PageHeader title={titleFor(target)}
          back={target.kind!=="book"&&parent?{href:parent.path,label:`Back to ${parent.name}`}:undefined}/>}
        {seo?.intro && <p className="max-w-prose text-sm leading-6 text-fg-secondary">{seo.intro}</p>}
        {seo && <p className="text-sm text-fg-secondary">{seo.original==="English"?"English":seo.original+" and English"} · {seo.translation}</p>}
      </header>
      {target.kind === "index" && <Suspense fallback={<div aria-busy="true" aria-label="Loading text collections"><Skeleton className="h-14 w-full"/></div>}>

        <TraditionIndex searchParams={searchParams} />
      </Suspense>}
      {target.kind === "category" && (target.category.slug==="book-of-mormon"&&!findCatalogBook("1-nephi")?.chapters.length)&&<Suspense fallback={<Skeleton className="h-14 w-full"/>}><SectionCategoryLink slug={target.category.slug}/></Suspense>}
      {target.kind === "category" && childCategories(target.category.slug).some(({slug})=>categoryHasText(slug)) && <BrowseRows label="Subcategories" items={childCategories(target.category.slug)
        .filter(({ slug }) => categoryHasText(slug))
        .map(({ slug, name }) => ({ href: browsePath([target.category.slug, slug]), name }))} />}
      {target.kind === "category" && target.category.slug==="quran" && <QuranSurahBrowser available={target.category.books.filter(slug=>Boolean(findCatalogBook(slug)?.chapters.length))}/>}
      {target.kind === "category" && target.category.slug!=="quran" && target.category.books.length > 0 && <BrowseRows label="Books" books items={target.category.books
        .flatMap((slug) => {
          const entry = findCatalogBook(slug);
          return entry?.chapters.length ? [{ href: browsePath([target.category.slug, slug]), name: entry.title }] : [];
        })} />}
      {target.kind === "subcategory" && <BrowseRows label="Books" books items={target.subcategory.books
        .flatMap((slug) => {
          const entry = findCatalogBook(slug);
          return entry ? [{ href: browsePath([target.category.slug, target.subcategory.slug, slug]), name: entry.title }] : [];
        })} />}
      {target.kind === "book" && (book?.chapters.length ? (
        <ol aria-label="Chapters" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 rounded-2xl bg-md-surface-container p-2">
          {book.chapters.map((number) => <li key={number}>
            <Link href={readPath(book.slug, number)} prefetch={false}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border-control bg-surface text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
              <span className="sr-only">{book.title} </span>{number}
            </Link>
          </li>)}
        </ol>
      ) : <EmptyState>No chapters are available yet.</EmptyState>)}
      {related.length > 0 && <section aria-labelledby="related-books" className="grid gap-2">
        <h2 id="related-books" className="text-lg font-medium">Related books</h2>
        <BrowseRows label="Related books" books items={related} />
      </section>}
      {research.length > 0 && <section aria-labelledby="book-research" className="grid gap-2">
        <h2 id="book-research" className="text-lg font-medium">Topics, people and places</h2>
        <BrowseRows label="Topics, people and places" items={research} />
      </section>}
    </main>
  );
}

const bibleBrowseReligions: BrowseReligion[] = traditions.map(tradition => ({id:tradition.id,label:tradition.title,href:browsePath([tradition.id]),collections:(traditionView([tradition.id])?.options??[]).map(option=>({href:browsePath(option.path),name:option.label}))}));


async function SectionCategoryLink({slug}:{slug:string}){
 const work=(await listSectionTraditionWorks()).find(item=>item.slug===(slug==="quran"?"quran":"book-of-mormon-1920"));
 return work?<BrowseRows label="Available text" items={[{name:work.title,href:sectionReaderHref(work.slug)}]}/>:<p className="text-sm text-fg-secondary">This text is not available yet.</p>;
}

/** One back arrow, always in the same place (#448): to the religions while one is open, otherwise to Resources.
 * Which religion opens is only known after the title is on screen, so the page decides with `data-browse-religion`. */
function BooksHeader() {
  return <div className="-ms-3 flex min-h-11 min-w-0 items-center gap-1">
    <span className="contents [main:has([data-browse-religion])_&]:hidden"><PageBackLink href="/research/resources" label="Back to Resources"/></span>
    <span className="hidden [main:has([data-browse-religion])_&]:contents"><PageBackLink href="/browse?tradition=all" label="Back to religions"/></span>
    <h1 className={pageTitleClass+" flex-1"}>Books</h1>
    <Link href={SECTION_INDEX} aria-label="Works by section" className={actionButtonClass("quiet")+" shrink-0"}><Layers aria-hidden="true" className="size-4"/><span className="sm:hidden">Sections</span><span className="max-sm:hidden">Works by section</span></Link>
  </div>;
}

/** The timeline and Browse open on the same choice, whether it was made in Profile or on an older account. */
const browseReligionOf:Partial<Record<string,BrowseReligion["id"]>>={Jewish:"judaism",Christian:"christianity",Islamic:"islam","Latter-day Saint":"latter-day-saint"};

async function TraditionIndex({searchParams}: Pick<Params, "searchParams">) {
  const works=await listSectionTraditionWorks();
  await countFeatureUse("browse");
  const browseReligions:BrowseReligion[]=[...bibleBrowseReligions];
  const quran=works.find(w=>w.slug==="quran"),mormon=works.find(w=>w.slug==="book-of-mormon-1920");
  const islam=expansionBrowseReligions[0],lds=expansionBrowseReligions[1];
  const islamCollections=[...(findCatalogBook("al-fatiha")?[{name:"Quran",href:browsePath(["quran"])}]:quran?[{name:quran.title,href:sectionReaderHref(quran.slug)}]:[]),...(hadeethEncAvailable()?[{name:hadeethEncTitle,href:hadeethEncPath}]:[])];
  if(islamCollections.length)browseReligions.push({id:"islam",label:islam.label,href:"/browse?tradition=islam",collections:islamCollections});
  if((await searchParams).tradition==="islam"&&islamCollections.length)return <section data-browse-religion className="grid min-w-0 gap-2"><h2 className="text-lg font-semibold">Islam</h2><BrowseRows label="Islamic texts" items={islamCollections}/></section>;
  const mormonScripture = findCatalogBook("1-nephi")?.chapters.length
    ? {name:"Book of Mormon",href:browsePath(["book-of-mormon"])}
    : mormon ? {name:mormon.title,href:sectionReaderHref(mormon.slug)} : null;
  const ldsScriptures=[...(mormonScripture?[mormonScripture]:[]),
    ...lds.collections.filter(slug=>slug!=="book-of-mormon"&&categoryHasText(slug)).map(slug=>({name:categoryBySlug(slug)!.name,href:browsePath([slug])}))];
  const ldsCollections=[...bibleBrowseReligions.find(r=>r.id==="christianity")!.collections,...ldsScriptures];
  if(ldsScriptures.length)browseReligions.push({id:lds.id,label:lds.label,href:"/browse?tradition=latter-day-saint",collections:ldsCollections});
  if((await searchParams).tradition===lds.id&&ldsScriptures.length)return <section data-browse-religion className="grid min-w-0 gap-2"><h2 className="text-lg font-semibold">{lds.label}</h2><BrowseRows label={lds.label+" collections"} items={ldsCollections}/></section>;
  if ((await searchParams).tradition === "all") return <><ReligionSelector religions={browseReligions}/></>;
  const account=await loadAccountShell();
  if(!account.signedIn)return <><ReligionSelector religions={browseReligions}/></>;
  const [{supabase,user},projects,resume]=await Promise.all([currentUser(),currentReaderProjects(),currentProjectResume()]);
  if(!supabase||!user)return <><ReligionSelector religions={browseReligions}/></>;
  const [projectTraditions,own]=await Promise.all([projectBrowseTraditions(supabase,projects.map(project=>project.slug)),ownTradition()]);
  return <BrowseTraditionDefault context={{projects,resumeSlug:resume?.project.slug??null,resumeHref:resume?.href??null,storageKey:projectResumeCookie(user.id)+":rail",initialPath:"/browse"}} religions={browseReligions} projectTraditions={projectTraditions} ownReligion={own?browseReligionOf[own]??null:null}/>;
}

function TraditionPage({view}: {view: TraditionView}) {
  const seo = traditionBookSeo(view);
  const trail = seo?.trail ?? [{ name: "Religions", path: "/browse?tradition=all" }, ...view.trail.map(step => ({name: step.label, path: browsePath(step.path)}))];
  const book = seo?.book;
  const parent = trail.at(-2);
  return <main className={pageFrame()}>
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
    <PageHeader title={view.title} back={!seo&&parent?{href:parent.path,label:view.trail.length===1?"Back to religions":`Back to ${parent.name}`}:undefined}/>
    {seo?.intro && <p className="max-w-prose text-sm leading-6 text-fg-secondary">{seo.intro}</p>}
    {seo && <p className="text-sm text-fg-secondary">{seo.original==="English"?"English":seo.original+" and English"} · {seo.translation}</p>}
    {book ? <ol aria-label="Chapters" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 rounded-2xl bg-md-surface-container p-2">
      {book.chapters.map(number => <li key={number}>
        <Link href={readPath(book.slug, number)} prefetch={false}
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
  if (!items.length) return <EmptyState>No texts are available here yet.</EmptyState>;
  return <ul aria-label={label} className={group}>
    {items.map(({ href, name }) => <li key={href}>
      <Link href={href} className={rowLink}>
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" />
      </Link>
    </li>)}
  </ul>;
}
