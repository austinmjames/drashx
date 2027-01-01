// Contents page and back-of-book indexes (#196, #197, #198), built from the sections that will
// actually print. Nothing outside those sections can be listed. The PDF paginator fills in page
// numbers; Word and EPUB name the chapter instead because their pages are not fixed.
import { markupText, parseMarkup } from "./print-markup";
import { escapePrint, isolatedText, type PrintBlock, type PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";
import { compareIndexedReferences, indexedReferenceKey, indexedReferenceLabel, scanScriptureReferences, type IndexedReference } from "./scripture-reference-index";
import { collectBibliography } from "./bibliography-collection";
import { bibliographySection, formatSources } from "./source-formatting";
import type { CitationRecord } from "./citation-records";
import { collectTocEntries } from "./toc-entries";

export const MAX_INDEX_TERMS = 500;
const MAX_CHAPTER_ENTRIES = 160;

/** `parent` is the place in the list of the term a sub-term belongs to. */
export type IndexTerm = { label: string; aliases: string[]; parent?: number };
// One term per line. Other spellings follow after semicolons: "Sabbath; Shabbat; שבת".
// A line that starts with a hyphen belongs to the term above it: "- rest".
export function parseIndexTerms(text: string): IndexTerm[] {
  const seen = new Set<string>();
  const terms: IndexTerm[] = [];
  let parent: number | undefined;
  for (const line of text.split(/\r?\n/u)) {
    if (terms.length >= MAX_INDEX_TERMS) break;
    const under = /^\s*[-\u2010-\u2015•]\s*/u.exec(line);
    const names = line.slice(under?.[0].length ?? 0).split(";").map(part => part.replace(/\s+/gu, " ").trim()).filter(Boolean);
    const name = fold(names[0] ?? "").text, at = under ? parent : undefined, key = `${at ?? ""}|${name}`;
    if (!name) continue;
    // A term written twice is one term, so what follows the second still belongs to it.
    if (seen.has(key)) { if (at === undefined) parent = terms.findIndex(term => term.parent === undefined && fold(term.label).text === name); continue; }
    seen.add(key);
    if (at === undefined) parent = terms.length;
    terms.push({ label: names[0], aliases: names, ...(at === undefined ? {} : { parent: at }) });
  }
  return terms;
}

// Case, accents, vowel points and direction marks do not affect matching.
function fold(text: string) {
  return { text: text.normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").toLocaleLowerCase("und").replace(/ς/gu, "σ").replace(/[\s\u05be]+/gu, " ").trim() };
}

/** Terms in a piece of text. A sub-term counts only where its own term is mentioned too. */
function termMatcher(terms: readonly IndexTerm[]) {
  // Matched apart, so "Sabbath rest" under "Sabbath" never hides the main term.
  const main = aliasMatcher(terms, term => term.parent === undefined), sub = aliasMatcher(terms, term => term.parent !== undefined);
  return (text: string) => { const found = main(text); return found.length ? [...found, ...sub(text).filter(i => found.includes(terms[i].parent!))] : found; };
}
function aliasMatcher(terms: readonly IndexTerm[], wanted: (term: IndexTerm) => boolean) {
  const byAlias = new Map<string, number[]>();
  terms.forEach((term, i) => wanted(term) && term.aliases.forEach(alias => {
    const key = fold(alias).text;
    if (key && !byAlias.get(key)?.includes(i)) byAlias.set(key, [...(byAlias.get(key) ?? []), i]);
  }));
  if (!byAlias.size) return () => [] as number[];
  const names = [...byAlias.keys()].sort((a, b) => b.length - a.length).map(key => key.replace(/[.*+?^${}()|[\]\\/-]/gu, "\\$&"));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join("|")})(?![\\p{L}\\p{N}])`, "gu");
  return (text: string) => [...new Set([...fold(text).text.matchAll(pattern)].flatMap(match => byAlias.get(match[0]) ?? []))];
}

const isVerse = (html: string) => html.startsWith('<div class="verse">') || html.startsWith('<span class="study-verse">');
const isStructure = (html: string) => /^<h[14][ >]/u.test(html);
// The author's own prose and every printed footnote. Scripture and generated headings are not index entries.
function indexableText(block: PrintBlock): string {
  const parts = [...block.notes];
  if (!isVerse(block.html) && !isStructure(block.html)) parts.push(block.html.replace(/<span class="study-reference">.*?<\/span>/gu,""));
  else if (block.html.startsWith('<h4 class="reference">') && block.html.includes("</h4><div")) parts.push(block.html.slice(block.html.indexOf("</h4>")+5));
  return parts.map(html => markupText(parseMarkup(html))).join("\n");
}
/** Every block that prints, on facing and study pages too. */
function printedBlocks(section: PrintSection): PrintBlock[] {
  return [...section.blocks,
    ...(section.facing?.rows ?? []).flatMap(row => [row.left, row.right]),
    ...(section.studyRows ?? []).flatMap(row => [row.verse, ...row.commentary]),
    ...(section.studyFacing ? [section.studyFacing.opener.left, section.studyFacing.opener.right, ...section.studyFacing.rows.flatMap(row => [row.left, row.right, ...row.commentary])] : []),
  ].filter(block => block !== undefined);
}
// Commas come and go in citations, so they do not count.
const citationKey = (text: string) => fold(text.replace(/,/gu, " ")).text;
const wordCharacter = /[\p{L}\p{N}]/u;
/** Saved sources that the printed prose or a footnote cites (#157), as "Cite a source" writes them: "(Buber 1923)", also inside a longer note, or the reference by author, year and title.
 * Two works with the same author and year read the same, so both are kept. */
export function citedSources(sections: readonly PrintSection[], sources: readonly CitationRecord[]): CitationRecord[] {
  if (!sources.length) return [];
  const text = citationKey([...new Set(sections.flatMap(printedBlocks))].map(indexableText).join("\n"));
  const cites = (wanted: string) => {
    for (let at = text.indexOf(wanted); wanted && at >= 0; at = text.indexOf(wanted, at + 1)) {
      if (!wordCharacter.test(text[at - 1] ?? " ") && !(wordCharacter.test(wanted.at(-1)!) && wordCharacter.test(text[at + wanted.length] ?? " "))) return true;
    }
    return false;
  };
  const cited = formatSources(sources, "author-date").filter(row => cites(citationKey(row.inText.slice(1, -1))) || cites(citationKey(row.work))).map(row => row.source.id);
  for (const row of formatSources(sources, "sbl")) if (cites(citationKey(row.work))) cited.push(row.source.id);
  const kept = new Set(collectBibliography(sources, cited).entries.map(entry => entry.id));
  return sources.filter(source => kept.has(source.id));
}

type BibliographyOptions = Pick<ExportOptions, "bibliography" | "citedSourcesOnly">;
/** What the preview says when the bibliography prints less than was saved. */
export function bibliographyNotice(sections: readonly PrintSection[], options: BibliographyOptions, sources: readonly CitationRecord[]): string | null {
  if (!options.bibliography) return null;
  if (!sources.length) return "This project has no saved sources, so there is no bibliography.";
  const left = options.citedSourcesOnly ? sources.length - citedSources(sections, sources).length : 0;
  if (!left) return null;
  return left === sources.length ? "No saved source is cited in this export, so there is no bibliography."
    : `The bibliography leaves out ${left} saved ${left === 1 ? "source that isn’t" : "sources that aren’t"} cited in this export.`;
}

const row = (label: string, mark: string, depth = 1): PrintBlock =>
  ({ html: `<p class="locator depth-${depth}"><span>${isolatedText(label)}</span><span data-pages="${mark}"></span></p>`, notes: [] });
const heading = (title: string): PrintBlock => ({ html: `<h1>${escapePrint(title)}</h1>`, notes: [] });

export function withBookApparatus(input: readonly PrintSection[], options: Pick<ExportOptions, "contentsPage" | "referenceIndex" | "subjectTerms" | "authorTerms" | "bibliography" | "citedSourcesOnly">, sources: readonly CitationRecord[] = []): PrintSection[] {
  const subjects = parseIndexTerms(options.subjectTerms ?? ""), authors = parseIndexTerms(options.authorTerms ?? "");
  const matchSubject = termMatcher(subjects), matchAuthor = termMatcher(authors);
  const refs = new Map<string, IndexedReference>();
  const usedSubjects = new Set<number>(), usedAuthors = new Set<number>();
  const indexing = Boolean(options.referenceIndex || subjects.length || authors.length);

  const mark = (block: PrintBlock): PrintBlock => {
    const text = indexableText(block);
    if (!text.trim()) return block;
    const marks: string[] = [];
    if (options.referenceIndex) for (const ref of scanScriptureReferences(text)) {
      const key = indexedReferenceKey(ref);
      refs.set(key, refs.get(key) ?? ref);
      if (!marks.includes(`ref:${key}`)) marks.push(`ref:${key}`);
    }
    for (const i of matchSubject(text)) { usedSubjects.add(i); marks.push(`subject:${i}`); }
    for (const i of matchAuthor(text)) { usedAuthors.add(i); marks.push(`author:${i}`); }
    return marks.length ? { ...block, marks: [...(block.marks??[]),...marks] } : block;
  };
  // Facing layouts print the same note on both pages; mark each object once.
  const cache = new Map<PrintBlock, PrintBlock>();
  const once = (block: PrintBlock) => { const made = cache.get(block) ?? mark(block); cache.set(block, made); return made; };
  let sections = input.map((section): PrintSection => indexing && section.folio !== "none" ? {
    ...section, blocks: section.blocks.map(once),
    ...(section.facing ? { facing: { rows: section.facing.rows.map(r => ({ ...r, ...(r.left ? { left: once(r.left) } : {}), ...(r.right ? { right: once(r.right) } : {}) })) } } : {}),
    ...(section.studyFacing ? { studyFacing: {...section.studyFacing,rows:section.studyFacing.rows.map(row=>({...row,left:once(row.left),right:once(row.right),commentary:row.commentary.map(once)}))} } : {}),
  } : section);

  const bibliography = options.bibliography && bibliographySection(options.citedSourcesOnly ? citedSources(input, sources) : sources, options.bibliography);
  if (bibliography) sections.push(bibliography);
  const backOfBook = (title: string, rows: PrintBlock[]) => { if (rows.length) sections.push({ title, folio: "arabic", startOnRecto: false, blocks: [heading(title), ...rows] }); };
  backOfBook("Scripture index", [...refs.entries()].sort(([ka, a], [kb, b]) => compareIndexedReferences(a, b, ka, kb))
    .map(([key, ref]) => row(indexedReferenceLabel(ref), `ref:${key}`)));
  const alphabetical = (terms: IndexTerm[], used: Set<number>, kind: string, parent?: number): PrintBlock[] => [...used].filter(i => terms[i].parent === parent)
    .sort((a, b) => { const x = fold(terms[a].label).text, y = fold(terms[b].label).text; return x < y ? -1 : x > y ? 1 : a - b; })
    .flatMap(i => [row(terms[i].label, `${kind}:${i}`, parent === undefined ? 1 : 2), ...(parent === undefined ? alphabetical(terms, used, kind, i) : [])]);
  backOfBook("Subject index", alphabetical(subjects, usedSubjects, "subject"));
  backOfBook("Author index", alphabetical(authors, usedAuthors, "author"));

  if (options.contentsPage) {
    const listed = collectTocEntries(sections).filter(entry => sections[entry.sectionIndex].folio !== "none");
    const chapters = listed.filter(entry => entry.depth === 2).length <= MAX_CHAPTER_ENTRIES;
    const entries = listed.filter(entry => entry.depth === 1 || chapters)
      // A facing chapter with an article prelude is two sections but one chapter.
      .filter((entry, i, all) => i === 0 || entry.depth === 1 || all[i - 1].label !== entry.label);
    const wanted = new Set(entries.map(entry => entry.sectionIndex));
    sections = sections.map((section, i) => wanted.has(i) ? { ...section, mark: `toc:${i}` } : section);
    const at = sections.findLastIndex(section => section.folio === "none") + 1;
    if (entries.length) {
      if(sections.some(section=>section.studyFacing?.flowing)){
        // The printed study edition gets a concise, grouped index of actual
        // chapter openings and individual article titles. A chapter prelude
        // is not a second chapter. Reflowable legacy exports are unchanged.
        const front:PrintBlock[]=[], scripture:PrintBlock[]=[], articles:PrintBlock[]=[], appendices:PrintBlock[]=[];
        const books=new Set<string>(), chapterKeys=new Set<string>();
        let lastBook:string|undefined;
        const numbered=(label:string,mark:string,depth=1)=>row(label,mark,depth);
        for(const [i,section] of sections.entries()){
          if(section.folio==="none")continue;
          for(const article of section.tocArticles??[])articles.push(numbered(article.label,article.mark));
          if(section.chapter!==undefined){
            if(!section.studyFacing?.flowing&&sections.some(s=>s.studyFacing?.flowing&&s.title===section.title&&s.chapter===section.chapter))continue;
            const key=JSON.stringify([section.title,section.chapter]);
            if(chapterKeys.has(key))continue;
            chapterKeys.add(key);
            if(!books.has(section.title)){
              books.add(section.title);
              if(!chapters){scripture.push(numbered(section.title,`toc:${i}`));continue;}
            }
            if(!chapters)continue;
            // Book names are quiet subheads; chapter numbers use a short label.
            const item=numbered(`Chapter ${section.chapter}`,`toc:${i}`,2);
            if(lastBook!==section.title)item.lead=`<h3 class="toc-book">${isolatedText(section.title)}</h3>`;
            lastBook=section.title;scripture.push(item);
          }else if(!section.tocArticles?.length){
            (section.folio==="roman"?front:appendices).push(numbered(section.title,`toc:${i}`));
          }
        }
        const compact:PrintBlock[]=[heading("Contents")];
        for(const [label,items] of [["Front matter",front],["Scripture",scripture],["Articles",articles],["Appendices and indexes",appendices]] as const){
          if(!items.length)continue;
          items[0]={...items[0],lead:`<h2 class="toc-group">${label}</h2>`+(items[0].lead??""),
            ...((label==="Articles"||label==="Appendices and indexes"&&!articles.length)&&scripture.length>=30?{breakBefore:true}:{})};
          compact.push(...items);
        }
        // Every chapter target must be marked even if its prelude supplied
        // the old collector's first entry.
        sections=sections.map((section,i)=>section.folio!=="none"?{...section,mark:`toc:${i}`}:section);
        sections.splice(at,0,{title:"Contents",folio:"roman",startOnRecto:true,blocks:compact});
      }else sections.splice(at, 0, { title: "Contents", folio: "roman", startOnRecto: true, blocks: [heading("Contents"), ...entries.map(entry => row(entry.label, `toc:${entry.sectionIndex}`, entry.depth))] });
    }
  }
  return sections;
}
