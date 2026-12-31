import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { EmptyState } from "@/app/components/empty-state";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { SearchField } from "@/app/components/search-field";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { familyByEra, familyEras, familyHref, familyIdPattern, familySources, inSources, kinLabel, readFamily, readFamilySources, searchFamily, type Family, type FamilyPerson, type FamilySource, type FamilyTree, type Relative } from "@/lib/family-tree";
import { familyTree } from "@/lib/family-tree-server";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import { researchCatalog } from "@/lib/research-entity-catalog";
import { entityHref } from "@/lib/research-entities";
import { findCatalogBook } from "@/lib/scripture";
import { AccountsButton } from "./accounts-button";
import { FamilyLine } from "./family-line";
import { SourceBadges, SourceMark } from "./source-badges";

export const metadata = noindexPublicMetadata("Family tree · DrashX", "Follow families through Scripture, with the verse behind every link.", "/research/family-tree");
type Props = { searchParams: Promise<{ person?: string | string[]; in?: string | string[]; q?: string | string[]; view?: string | string[]; era?: string | string[]; page?: string | string[] }> };
const most = 12;

/** "Omni 1:3–8", linked to the reader. */
function VerseLink({ at }: { at: string }) {
  const [from, to] = at.split("-"), [code, chapter, verse] = from.split("."), book = findCatalogBook(code); if (!book) return null;
  const last = to?.split(".")[2], title = book.work === "quran" ? "Quran" : book.title;
  return <Link prefetch={false} href={`/read/${book.slug}/${chapter}?v=${verse}&resume=0`} className="inline-flex min-h-11 items-center text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{title} {chapter}:{verse}{last && last !== verse ? `–${last}` : ""}</Link>;
}
const remark = { "": "", "?": "uncertain", d: "descendant", o: "another account" } as const;

function Card({ item, chosen, root, above }: { item: Relative; above: boolean; chosen: readonly FamilySource[]; root: string }) {
  const { person, note, children } = item;
  return <li className="min-w-0"><Link href={familyHref(person.id, chosen, root)} prefetch={false} scroll={false}
    className={`grid min-h-11 min-w-24 max-w-52 justify-items-center gap-0.5 rounded-2xl border bg-surface px-3 py-2 text-center hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring ${note ? "border-dashed border-border-control" : "border-border-subtle"}`}>
    <span className="text-sm font-medium wrap-anywhere">{person.name}</span>
    {note && <span className="text-xs text-fg-secondary">{note === "d" && above ? "ancestor" : remark[note]}</span>}
    <span className="flex items-center gap-2 text-xs text-fg-secondary"><SourceBadges sources={person.sources} />{children > 0 && <span title={`${children} ${children === 1 ? "child" : "children"}`} className="tabular-nums">+{children}<span className="sr-only"> {children === 1 ? "child" : "children"}</span></span>}</span>
  </Link></li>;
}
/** One row of the tree. People the filter leaves out are counted, never silently dropped. */
function Row({ label, items, chosen, root, fold = false, above = false }: { label: string; items: Relative[]; chosen: readonly FamilySource[]; root: string; fold?: boolean; /** The people before the open person. */ above?: boolean }) {
  if (!items.length) return null;
  const shown = items.filter(item => inSources(item.person, chosen)), hidden = items.length - shown.length;
  const list = (part: Relative[]) => <ul className="flex min-w-0 flex-wrap justify-center gap-2">{part.map(item => <Card key={item.person.id} item={item} above={above} chosen={chosen} root={root} />)}</ul>;
  const body = <div className="grid min-w-0 gap-2">{list(shown.slice(0, most))}
    {shown.length > most && <details className="min-w-0"><DisclosureSummary className="mx-auto w-fit">{shown.length - most} more</DisclosureSummary>{list(shown.slice(most))}</details>}
    {hidden > 0 && <p className="mx-auto w-fit rounded-full border border-dashed border-border-control px-2.5 py-1 text-xs text-fg-secondary">{hidden} hidden by filter</p>}</div>;
  if (fold) return <details className="min-w-0"><DisclosureSummary className="mx-auto w-fit">{label} · {items.length}</DisclosureSummary>{body}</details>;
  return <section aria-label={label} className="grid min-w-0 gap-1.5"><h2 className="text-center text-xs font-medium text-fg-secondary">{label}</h2>{body}</section>;
}
const Stem = () => <span aria-hidden="true" className="mx-auto h-5 w-px bg-border-control" />;

function Accounts({ family }: { family: Family }) {
  const line = (item: Relative, words: string): ReactNode => <li key={words + item.person.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 py-1"><p className="min-w-0 text-sm">{item.text ?? words}{item.note === "?" ? " This link is inferred or uncertain." : item.note === "d" ? " Generations between them are not named." : ""}</p><VerseLink at={item.at} /></li>;
  const { person } = family;
  return <div className="grid gap-3 pb-2 text-start text-sm">
    {(family.others.length > 0 || family.notes.length > 0) && <section><h3 className="text-sm font-semibold">Other accounts</h3><ul className="divide-y divide-border-subtle">{family.others.map(item => line(item, ""))}{family.notes.map(note => <li key={note.text} className="py-1"><p className="text-sm">{note.text}</p><div className="flex flex-wrap gap-x-4">{note.refs.map(ref => <VerseLink key={ref} at={ref} />)}</div></li>)}</ul></section>}
    {family.parents.length + family.partners.length + family.children.length + family.stated.length > 0 && <section><h3 className="text-sm font-semibold">Where it is written</h3><ul className="divide-y divide-border-subtle">
      {family.parents.map(item => line(item, `${item.person.name}, ${item.note === "d" ? "ancestor" : item.person.female ? "mother" : "father"} of ${person.name}`))}
      {family.partners.map(item => line(item, `${person.name} and ${item.person.name}`))}
      {family.children.map(item => line(item, `${item.person.name}, ${item.note === "d" ? "descendant" : "child"} of ${person.name}`))}
      {family.stated.map(item => line(item, `${item.person.name}, ${item.person.female ? "sister" : "brother"} of ${person.name}`))}</ul></section>}
  </div>;
}

function Tree({ tree, family, chosen }: { tree: FamilyTree; family: Family; chosen: readonly FamilySource[] }) {
  const { person } = family, root = tree.root, start = family.line[0].person;
  return <div className="grid min-w-0 gap-3">
    {family.line.length > 1 && <FamilyLine key={person.id} label={`From ${start.name} to ${person.name}`} steps={family.line.map(step => ({ id: step.person.id, name: step.person.name, href: familyHref(step.person.id, chosen, root), hidden: !inSources(step.person, chosen), gap: step.note === "d", unsure: step.note === "?" }))} />}
    <div data-family-tree className="grid min-w-0 gap-1 rounded-2xl bg-md-surface-container p-3 sm:p-4">
      <Row above label="Parents" items={[...family.parents, ...family.others]} chosen={chosen} root={root} />
      {family.parents.length + family.others.length > 0 && <Stem />}
      <section aria-label={person.name} className="mx-auto grid w-full max-w-sm min-w-0 justify-items-center gap-1 rounded-2xl border-2 border-fg-primary bg-surface p-3 text-center">
        <div className="grid w-full grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center"><span /><h2 className="text-lg font-semibold wrap-anywhere">{person.name}</h2>
          {family.parents.length + family.others.length + family.partners.length + family.children.length + family.stated.length + family.notes.length > 0 && <AccountsButton key={person.id} name={person.name}><Accounts family={family} /></AccountsButton>}</div>
        {person.about && <p className="text-sm text-fg-secondary">{person.about}</p>}
        <SourceBadges sources={person.sources} />
        {(family.others.length > 0 || family.notes.length > 0) && <p className="text-xs text-fg-secondary">The accounts differ. See the sources.</p>}
        <div className="flex flex-wrap justify-center gap-x-4 text-sm">{person.entity ? <Link prefetch={false} href={entityHref(person.entity)} className="inline-flex min-h-11 items-center text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">All verses</Link> : person.first && <VerseLink at={person.first} />}</div>
      </section>
      {family.partners.length > 0 && <><Stem /><Row label={person.group ? "With" : person.female ? "Husbands and partners" : "Wives and partners"} items={family.partners} chosen={chosen} root={root} /></>}
      {family.children.length > 0 && <><Stem /><Row label="Children" items={family.children} chosen={chosen} root={root} /></>}
      <Row label="Brothers and sisters" items={family.siblings} chosen={chosen} root={root} fold />
    </div>
    {!family.fromRoot && family.line.length < 2 && !family.children.length && !family.partners.length && !family.siblings.length && <p className="text-sm text-fg-secondary">No family is written for this person.</p>}
    {!family.fromRoot && family.line.length + family.children.length + family.partners.length > 1 && <p className="text-sm text-fg-secondary">No line from Adam is written for {start.name}.</p>}
  </div>;
}

const perPage = 96;
function People({ people, chosen, root, mark = false }: { people: FamilyPerson[]; chosen: readonly FamilySource[]; root: string; mark?: boolean }) {
  return <ul className="flex min-w-0 flex-wrap gap-x-1">{people.map(person => <li key={person.id} className="min-w-0"><Link href={familyHref(person.id, chosen, root, { view: "timeline" })} prefetch={false} scroll={false}
    className={`relative isolate inline-flex min-h-11 max-w-full items-center gap-2 px-3 text-sm before:absolute before:inset-x-0 before:inset-y-1.5 before:-z-10 before:rounded-full before:border hover:before:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring ${mark ? "font-semibold before:border-2 before:border-fg-primary" : "before:border-border-subtle before:bg-surface"}`}>
    <span className="min-w-0 wrap-anywhere">{person.name}</span><SourceBadges sources={person.sources} /></Link></li>)}</ul>;
}
/** People by the period the source gives them. Who has no written line from Adam stands apart. */
function Timeline({ tree, family, chosen, era, page }: { tree: FamilyTree; family: Family; chosen: readonly FamilySource[]; era: string; page: number }) {
  const root = tree.root, groups = familyByEra(tree, family.person.id, chosen), one = groups.find(group => group.era === era), few = 10;
  if (one) {
    const everyone = [...one.linked, ...one.unlinked], pages = Math.max(1, Math.ceil(everyone.length / perPage)), now = Math.min(page, pages), part = everyone.slice((now - 1) * perPage, now * perPage);
    const at = (next: number) => familyHref(family.person.id, chosen, root, { view: "timeline", era: one.era, page: next });
    const linked = part.filter(person => tree.linked.has(person.id)), apart = part.filter(person => !tree.linked.has(person.id));
    return <section aria-labelledby="period" className="grid min-w-0 gap-3"><div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><h2 id="period" className="text-lg font-semibold">{one.label}</h2><Link href={familyHref(family.person.id, chosen, root, { view: "timeline" })} prefetch={false} className={actionButtonClass("quiet")}>All periods</Link></div>
      {linked.length > 0 && <div className="grid min-w-0 gap-1"><h3 className="text-sm text-fg-secondary">With a line from Adam</h3><People people={linked} chosen={chosen} root={root} /></div>}
      {apart.length > 0 && <div className="grid min-w-0 gap-1"><h3 className="text-sm text-fg-secondary">Unlinked in this period</h3><People people={apart} chosen={chosen} root={root} /></div>}
      {!part.length && <EmptyState>No one else in the chosen texts.</EmptyState>}
      {pages > 1 && <nav aria-label="Pages" className="flex items-center justify-between gap-2 text-sm">{now > 1 ? <Link prefetch={false} href={at(now - 1)} className={actionButtonClass("quiet")}>Previous</Link> : <span />}<span className="text-fg-secondary tabular-nums">{now} of {pages}</span>{now < pages ? <Link prefetch={false} href={at(now + 1)} className={actionButtonClass("quiet")}>Next</Link> : <span />}</nav>}
    </section>;
  }
  return <div data-family-timeline className="grid min-w-0 gap-3">
    <p className="text-sm text-fg-secondary">{family.line.length > 1 ? `The line to ${family.person.name} is outlined.` : family.person.name === "Adam" ? "Choose a person to outline their line." : `No line from Adam is written for ${family.person.name}.`} Periods, not years: Scripture does not date most lives.</p>
    <ol className="grid min-w-0 border-s border-border-control ps-4">{groups.map(group => {
      const rest = group.linked.length + group.unlinked.length - Math.min(few, group.linked.length);
      return <li key={group.era} className="relative min-w-0 pb-4"><span aria-hidden="true" className="absolute -start-[1.3125rem] top-2 size-2 rounded-full bg-fg-primary" />
        <section aria-label={group.label} className="grid min-w-0 gap-1"><h2 className="text-base font-semibold">{group.label}</h2>
          {group.line.length > 0 && <People mark people={group.line} chosen={chosen} root={root} />}
          <People people={group.linked.slice(0, few)} chosen={chosen} root={root} />
          {group.unlinked.length > 0 && <details className="min-w-0"><DisclosureSummary className="w-fit text-fg-secondary">Unlinked in this period · {group.unlinked.length}</DisclosureSummary><People people={group.unlinked.slice(0, few)} chosen={chosen} root={root} /></details>}
          <div className="flex flex-wrap items-center gap-x-4 text-sm">{rest > 0 && <Link prefetch={false} href={familyHref(family.person.id, chosen, root, { view: "timeline", era: group.era })} className="inline-flex min-h-11 items-center text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">All {(group.linked.length + group.unlinked.length).toLocaleString("en-US")}<span className="sr-only"> people, {group.label}</span></Link>}
            {group.hidden > 0 && <span className="text-xs text-fg-secondary">{group.hidden.toLocaleString("en-US")} hidden by filter</span>}</div></section></li>;
    })}</ol>
  </div>;
}

async function Content({ searchParams }: Props) {
  const query = await searchParams, tree = familyTree(), chosen = readFamilySources(query.in), search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const asked = typeof query.person === "string" ? query.person : query.person === undefined ? tree.root : "", family = familyIdPattern.test(asked) ? readFamily(tree, asked) : null;
  const found = search ? searchFamily(tree, search) : null, items = found?.items.filter(person => inSources(person, chosen)) ?? [];
  const timeline = query.view === "timeline", era = timeline && typeof query.era === "string" && familyEras.some(([key]) => key === query.era) ? query.era : "", page = typeof query.page === "string" && /^[1-9]\d?$/.test(query.page) ? Number(query.page) : 1;
  const toggle = (source: FamilySource) => familySources.flatMap(([key]) => (key === source ? !chosen.includes(key) : chosen.includes(key)) ? [key] : []);
  const address = (sources: readonly FamilySource[]) => { const base = familyHref(family?.person.id ?? null, sources, tree.root, timeline ? { view: "timeline" } : {}); return search ? base + (base.includes("?") ? "&" : "?") + "q=" + encodeURIComponent(search) : base; };
  const chip = `${segmentClass} before:bg-fg-primary/5`, { sources } = researchCatalog();
  return <main className={pageFrame()}>
    <PageHeader title="Family tree" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <form role="search" aria-label="Family tree" action="/research/family-tree" className="min-w-0">
      {timeline && <input type="hidden" name="view" value="timeline" />}
      {chosen.length > 0 && <input type="hidden" name="in" value={chosen.join(",")} />}
      <SearchField key={search} name="q" label="Find a person" defaultValue={search} />
    </form>
    <nav aria-label="View" className={`grid w-full max-w-xs grid-cols-2 ${segmentTrackClass}`}>{([["Tree", undefined], ["Timeline", "timeline"]] as const).map(([name, view]) => <Link key={name} href={familyHref(family?.person.id ?? null, chosen, tree.root, { view })} prefetch={false} scroll={false} aria-current={(view === "timeline") === timeline ? "page" : undefined} className={segmentClass}>{name}</Link>)}</nav>
    <nav aria-label="Named in" className="-ms-0.5 flex min-w-0 flex-wrap"><Link href={address([])} prefetch={false} scroll={false} aria-current={chosen.length ? undefined : "page"} className={chip}>All texts</Link>
      {familySources.map(([key, name]) => <Link key={key} href={address(toggle(key))} prefetch={false} scroll={false} aria-current={chosen.includes(key) ? "page" : undefined} className={chip}><SourceMark source={key} />{name}</Link>)}</nav>
    {found ? <section aria-label="People found" className="grid min-w-0 gap-2"><p role="status" className="text-sm text-fg-secondary">{items.length < found.total ? `${items.length} of ${found.total} people` : `${found.total} ${found.total === 1 ? "person" : "people"}`}</p>
      {!items.length ? <EmptyState>No one by that name is here{chosen.length ? " in the chosen texts" : ""}.</EmptyState> : <ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{items.map(person => <li key={person.id}><Link href={familyHref(person.id, chosen, tree.root, timeline ? { view: "timeline" } : {})} prefetch={false} className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl px-3 py-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="grid min-w-0 flex-1"><span className="font-medium wrap-anywhere">{person.name}</span><span className="text-sm text-fg-secondary wrap-anywhere">{kinLabel(tree, person)}</span></span><SourceBadges sources={person.sources} /><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" /></Link></li>)}</ul>}
    </section> : family && timeline ? <Timeline tree={tree} family={family} chosen={chosen} era={era} page={page} /> : family ? <Tree tree={tree} family={family} chosen={chosen} /> : <StatusNotice tone="warning">This person is not in the family tree. <Link href="/research/family-tree" className={actionButtonClass("quiet")}>Start with Adam</Link></StatusNotice>}
    <p className="text-xs text-fg-secondary">Each link gives the passage it rests on. Dashed links are inferred, uncertain or from another account. Family links adapted from <a href={sources.step.url} target="_blank" rel="noreferrer" className="text-md-primary underline">STEPBible TIPNR</a>, {sources.step.attribution}, CC BY 4.0. Quran and Book of Mormon families added by DrashX.</p>
  </main>;
}

export default function Page(props: Props) {
  return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-48" /><Skeleton className="h-11 w-full rounded-full" /><Skeleton className="h-11 w-full max-w-md" /><Skeleton className="h-96 w-full rounded-2xl" /></main>}><Content {...props} /></Suspense>;
}
