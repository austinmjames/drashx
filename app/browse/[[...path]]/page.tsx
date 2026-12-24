import { expansionBrowseReligions, expansionReligionForCollection } from "@/lib/browse-expansion-religions";
import { loadDailyVerseReligion } from "@/lib/daily-verse-preference";
import { PageBackLink, pageTitleRowClass } from "@/app/components/page-back-link";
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
import { traditions, traditionView, type TraditionView } from "@/lib/tradition-browse";
import { notFound } from "next/navigation";
import { BookOpen, CalendarDays, ChevronRight, Download, Hash, Layers, Library, Map, MapPin } from "lucide-react";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { JsonLd } from "@/app/components/json-ld";
import { bookData, bookSeo, traditionBookSeo, relatedBooks, browseCrumbs, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { browsePath, categoryBySlug, categoryHasText, childCategories, readPath, resolveBrowsePath } from "@/lib/library";
import { SECTION_INDEX,listSectionTraditionWorks,sectionReaderHref } from "@/lib/section-reader";
import { findCatalogBook } from "@/lib/scripture";
import {hadeethEncAvailable,hadeethEncPath,hadeethEncTitle} from "@/lib/hadeethenc-catalog";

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
  const expansionReligion = target.kind !== "index" ? expansionReligionForCollection(target.category.slug) : undefined;
  if (expansionReligion) trail.splice(1,0,{name:expansionReligion.label,path:"/browse?tradition="+expansionReligion.id});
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
            <Library aria-hidden="true" strokeWidth={1.5} className={`size-5 shrink-0 text-fg-secondary ${target.kind==="index"?"hidden sm:block":""}`} />
            <h1 className="min-w-0 font-display text-[28px] leading-[1.25] font-semibold text-balance">{titleFor(target)}</h1>
          </div>
          {target.kind === "index" && <Link href={SECTION_INDEX} aria-label="Works by section" title="Works by section"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-sm font-medium text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            <Layers aria-hidden="true" className="size-4 shrink-0" />
            <span className="sm:hidden">Sections</span><span className="hidden sm:inline">Works by section</span>
          </Link>}
        </div>
        {seo?.intro && <p className="max-w-prose text-sm leading-6 text-fg-secondary">{seo.intro}</p>}
        {seo && <p className="text-sm text-fg-secondary">{seo.original==="English"?"English":seo.original+" and English"} · {seo.translation}</p>}
        {target.kind === "index" && <p className="text-sm leading-6 text-fg-secondary">Browse collections by religion. Shared books open the same text.</p>}
      </header>
      {target.kind === "index" && <Suspense fallback={<div aria-busy="true" aria-label="Loading text collections"><Skeleton className="h-14 w-full"/></div>}>

        <TraditionIndex searchParams={searchParams} />
      </Suspense>}
      {target.kind === "category" && (target.category.slug==="book-of-mormon"&&!findCatalogBook("1-nephi")?.chapters.length)&&<Suspense fallback={<Skeleton className="h-14 w-full"/>}><SectionCategoryLink slug={target.category.slug}/></Suspense>}
      {target.kind === "category" && childCategories(target.category.slug).some(({slug})=>categoryHasText(slug)) && <BrowseRows label="Subcategories" items={childCategories(target.category.slug)
        .filter(({ slug }) => categoryHasText(slug))
        .map(({ slug, name }) => ({ href: browsePath([target.category.slug, slug]), name }))} />}
      {target.kind === "category" && target.category.books.length > 0 && <BrowseRows label={target.category.slug==="quran"?"Surahs":"Books"} books items={target.category.books
        .flatMap((slug) => {
          const entry = findCatalogBook(slug);
          return entry?.chapters.length ? [{ href: target.category.slug==="quran"?readPath(slug,entry.chapters[0]):browsePath([target.category.slug, slug]), name: entry.title }] : [];
        })} />}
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

const bibleBrowseReligions: BrowseReligion[] = traditions.map(tradition => ({id:tradition.id,label:tradition.title,href:browsePath([tradition.id]),collections:(traditionView([tradition.id])?.options??[]).map(option=>({href:browsePath(option.path),name:option.label}))}));


async function SectionCategoryLink({slug}:{slug:string}){
 const work=(await listSectionTraditionWorks()).find(item=>item.slug===(slug==="quran"?"quran":"book-of-mormon-1920"));
 return work?<BrowseRows label="Available text" items={[{name:work.title,href:sectionReaderHref(work.slug)}]}/>:<p className="text-sm text-fg-secondary">This text is not available yet.</p>;
}

async function TraditionIndex({searchParams}: Pick<Params, "searchParams">) {
  const works=await listSectionTraditionWorks();
  const browseReligions:BrowseReligion[]=[...bibleBrowseReligions];
  const quran=works.find(w=>w.slug==="quran"),mormon=works.find(w=>w.slug==="book-of-mormon-1920");
  const islam=expansionBrowseReligions[0],lds=expansionBrowseReligions[1];
  const islamCollections=[...(findCatalogBook("al-fatiha")?[{name:"Quran",href:browsePath(["quran"])}]:quran?[{name:quran.title,href:sectionReaderHref(quran.slug)}]:[]),...(hadeethEncAvailable()?[{name:hadeethEncTitle,href:hadeethEncPath}]:[])];
  if(islamCollections.length)browseReligions.push({id:"islam",label:islam.label,href:"/browse?tradition=islam",collections:islamCollections});
  if((await searchParams).tradition==="islam"&&islamCollections.length)return <><header className={pageTitleRowClass}><PageBackLink href="/browse?tradition=all" label="All religions"/><h2 className="text-xl font-semibold">Islam</h2></header><BrowseRows label="Islamic texts" items={islamCollections}/><ResearchTools/></>;
  const mormonScripture = findCatalogBook("1-nephi")?.chapters.length
    ? {name:"Book of Mormon",href:browsePath(["book-of-mormon"])}
    : mormon ? {name:mormon.title,href:sectionReaderHref(mormon.slug)} : null;
  const ldsScriptures=[...(mormonScripture?[mormonScripture]:[]),
    ...lds.collections.filter(slug=>slug!=="book-of-mormon"&&categoryHasText(slug)).map(slug=>({name:categoryBySlug(slug)!.name,href:browsePath([slug])}))];
  const ldsCollections=[...bibleBrowseReligions.find(r=>r.id==="christianity")!.collections,...ldsScriptures];
  if(ldsScriptures.length)browseReligions.push({id:lds.id,label:lds.label,href:"/browse?tradition=latter-day-saint",collections:ldsCollections});
  if((await searchParams).tradition===lds.id&&ldsScriptures.length)return <><header className={pageTitleRowClass}><PageBackLink href="/browse?tradition=all" label="All religions"/><h2 className="text-xl font-semibold">{lds.label}</h2></header><BrowseRows label={lds.label+" collections"} items={ldsCollections}/><ResearchTools/></>;
  if ((await searchParams).tradition === "all") return <><ReligionSelector religions={browseReligions}/><ResearchTools/></>;
  const account=await loadAccountShell();
  if(!account.signedIn)return <><ReligionSelector religions={browseReligions}/><ResearchTools/></>;
  const [{supabase,user},projects,resume]=await Promise.all([currentUser(),currentReaderProjects(),currentProjectResume()]);
  if(!supabase||!user)return <><ReligionSelector religions={browseReligions}/><ResearchTools/></>;
  const projectTraditions=await projectBrowseTraditions(supabase,projects.map(project=>project.slug));
  return <BrowseTraditionDefault context={{projects,resumeSlug:resume?.project.slug??null,resumeHref:resume?.href??null,storageKey:projectResumeCookie(user.id)+":rail",initialPath:"/browse"}} religions={browseReligions} projectTraditions={projectTraditions} userNaming={account.readerNaming} userReligion={account.religion} allResearchTools={<ResearchTools/>} preferredResearchTools={<ResearchTools/>}/>;
}

function TraditionPage({view}: {view: TraditionView}) {
  const seo = traditionBookSeo(view);
  const trail = seo?.trail ?? [{ name: "Religions", path: "/browse?tradition=all" }, ...view.trail.map(step => ({name: step.label, path: browsePath(step.path)}))];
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
        {!seo && parent && <PageBackLink href={parent.path} label={view.trail.length===1?"Back to religions":`Back to ${parent.name}`} className={`-ms-2 ${view.trail.length===1?"":"md:hidden"}`} />}
        <Library aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary" />
        <h1 className="min-w-0 font-display text-[28px] leading-[1.25] font-semibold text-balance">{view.title}</h1>
      </div>
    </div>
    {seo?.intro && <p className="max-w-prose text-sm leading-6 text-fg-secondary">{seo.intro}</p>}
    {seo && <p className="text-sm text-fg-secondary">{seo.original==="English"?"English":seo.original+" and English"} · {seo.translation}</p>}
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
    {view.trail.length===1 && <Suspense fallback={null}><ResearchTools /></Suspense>}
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


async function ResearchTools() {
  const showDaily=!!await loadDailyVerseReligion();
  const tools = [
    ...(showDaily ? [{href:"/browse/verse-of-the-day",label:"Verse of the day",Icon:CalendarDays}] : []),
    {href:"/search/concordance",label:"Strong’s concordance",Icon:Hash},
    {href:"/research/people-places",label:"People & places",Icon:MapPin},
    {href:"/research/maps-timelines",label:"Maps & timelines",Icon:Map},
    {href:"/offline/index.html",label:"Offline reading",Icon:Download},
  ];
  return <section className="grid gap-2" aria-labelledby="browse-research-tools">
    <h2 id="browse-research-tools" className="text-sm font-medium text-fg-secondary"><Link href="/research/resources" className="inline-flex min-h-11 items-center gap-1 rounded-lg hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">Research tools <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180"/></Link></h2>
    <div className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
      {tools.map(({href,label,Icon})=>{
        const content=<><Icon aria-hidden="true" className="size-5 shrink-0 text-md-primary" />
        <span className="min-w-0 flex-1">{label}</span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" /></>;
        return href.startsWith("/offline/")?<a key={href} href={href} className={rowLink}>{content}</a>:<Link key={href} href={href} className={rowLink}>{content}</Link>;
      })}
    </div>
  </section>;
}
