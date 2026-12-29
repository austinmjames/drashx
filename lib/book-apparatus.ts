// Contents page and back-of-book indexes (#196, #197, #198), built from the sections that will
// actually print. Nothing outside those sections can be listed. The PDF paginator fills in page
// numbers; Word and EPUB name the chapter instead because their pages are not fixed.
import { ALL_BOOKS } from "@/scripts/catalog";
import { referenceLabel, type ParsedReference } from "./references";
import { markupText, parseMarkup } from "./print-markup";
import { escapePrint, isolatedText, type PrintBlock, type PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";
import { scanScriptureReferences } from "./scripture-reference-index";
import { bibliographySection } from "./source-formatting";
import type { CitationRecord } from "./citation-records";
import { collectTocEntries } from "./toc-entries";

export const MAX_INDEX_TERMS = 500;
const MAX_CHAPTER_ENTRIES = 160;
const bookOrder = new Map(ALL_BOOKS.map((book, i) => [book.osis, i]));

export type IndexTerm = { label: string; aliases: string[] };
// One term per line. Other spellings follow after semicolons: "Sabbath; Shabbat; שבת".
export function parseIndexTerms(text: string): IndexTerm[] {
  const seen = new Set<string>();
  return text.split(/\r?\n/u).flatMap(line => {
    const names = line.split(";").map(part => part.replace(/\s+/gu, " ").trim()).filter(Boolean);
    const key = fold(names[0] ?? "").text;
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [{ label: names[0], aliases: names }];
  }).slice(0, MAX_INDEX_TERMS);
}

// Case, accents, vowel points and direction marks do not affect matching.
function fold(text: string) {
  return { text: text.normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").toLocaleLowerCase("und").replace(/ς/gu, "σ").replace(/[\s\u05be]+/gu, " ").trim() };
}

function termMatcher(terms: readonly IndexTerm[]) {
  const byAlias = new Map<string, number[]>();
  terms.forEach((term, i) => term.aliases.forEach(alias => {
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
const refKey = (ref: ParsedReference) => `${ref.osis}|${ref.chapter}|${ref.verseStart}|${ref.verseEnd}`;
const row = (label: string, mark: string, depth = 1): PrintBlock =>
  ({ html: `<p class="locator depth-${depth}"><span>${isolatedText(label)}</span><span data-pages="${mark}"></span></p>`, notes: [] });
const heading = (title: string): PrintBlock => ({ html: `<h1>${escapePrint(title)}</h1>`, notes: [] });

export function withBookApparatus(input: readonly PrintSection[], options: Pick<ExportOptions, "contentsPage" | "referenceIndex" | "subjectTerms" | "authorTerms" | "bibliography">, sources: readonly CitationRecord[] = []): PrintSection[] {
  const subjects = parseIndexTerms(options.subjectTerms ?? ""), authors = parseIndexTerms(options.authorTerms ?? "");
  const matchSubject = termMatcher(subjects), matchAuthor = termMatcher(authors);
  const refs = new Map<string, ParsedReference>();
  const usedSubjects = new Set<number>(), usedAuthors = new Set<number>();
  const indexing = Boolean(options.referenceIndex || subjects.length || authors.length);

  const mark = (block: PrintBlock): PrintBlock => {
    const text = indexableText(block);
    if (!text.trim()) return block;
    const marks: string[] = [];
    if (options.referenceIndex) for (const ref of scanScriptureReferences(text)) {
      const key = refKey(ref);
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

  const bibliography = options.bibliography && bibliographySection(sources, options.bibliography);
  if (bibliography) sections.push(bibliography);
  const backOfBook = (title: string, rows: PrintBlock[]) => { if (rows.length) sections.push({ title, folio: "arabic", startOnRecto: false, blocks: [heading(title), ...rows] }); };
  backOfBook("Scripture index", [...refs.entries()].sort(([ka, a], [kb, b]) =>
    (bookOrder.get(a.osis) ?? Infinity) - (bookOrder.get(b.osis) ?? Infinity) || (a.chapter ?? 0) - (b.chapter ?? 0) ||
    (a.verseStart ?? 0) - (b.verseStart ?? 0) || (a.verseEnd ?? 0) - (b.verseEnd ?? 0) || (ka < kb ? -1 : 1))
    .map(([key, ref]) => row(referenceLabel(ref), `ref:${key}`)));
  const alphabetical = (terms: IndexTerm[], used: Set<number>, kind: string) => [...used]
    .sort((a, b) => { const x = fold(terms[a].label).text, y = fold(terms[b].label).text; return x < y ? -1 : x > y ? 1 : a - b; })
    .map(i => row(terms[i].label, `${kind}:${i}`));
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
