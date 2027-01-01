import { researchPrintCss } from "./project-research-print";
import { paragraphStyleCss } from "./export-paragraph-styles";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import serverChromium from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { hardcoverPageCountWarning, hardcoverPreset } from "./print";
import { ExportProblem } from "./export-problem";
import type { PrintBlock, PrintFacingRow, PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";

const fontFaces = [
  ["Latin", "@fontsource/noto-serif/files/noto-serif-latin-400-normal.woff2", 400],
  ["Latin", "@fontsource/noto-serif/files/noto-serif-latin-700-normal.woff2", 700],
  ["Latin", "@fontsource/noto-serif/files/noto-serif-latin-400-italic.woff2", 400, "italic"],
  ["Hebrew", "@fontsource/noto-serif-hebrew/files/noto-serif-hebrew-hebrew-400-normal.woff2", 400],
  ["Greek", "@fontsource/noto-serif/files/noto-serif-greek-400-normal.woff2", 400],
  ["Greek", "@fontsource/noto-serif/files/noto-serif-greek-400-italic.woff2", 400, "italic"],
  ["Greek polytonic", "@fontsource/noto-serif/files/noto-serif-greek-ext-400-normal.woff2", 400],
  ["Greek polytonic", "@fontsource/noto-serif/files/noto-serif-greek-ext-400-italic.woff2", 400, "italic"],
] as const;
const studyFontFaces = [
  ["Study Latin","@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2",400],
  ["Study Latin","@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff2",700],
  ["Study Latin","@fontsource/noto-sans/files/noto-sans-latin-400-italic.woff2",400,"italic"],
  ["Study Hebrew","@fontsource/noto-sans-hebrew/files/noto-sans-hebrew-hebrew-400-normal.woff2",400],
  ["Study Greek","@fontsource/noto-sans/files/noto-sans-greek-400-normal.woff2",400],
  ["Study Greek Extended","@fontsource/noto-sans/files/noto-sans-greek-ext-400-normal.woff2",400],
] as const;
const fontCSS = async (includeArabic:boolean,includeStudy:boolean) => {
  const existing=await Promise.all([...fontFaces,...(includeStudy?studyFontFaces:[])].map(async ([name,path,weight,style="normal"]) => {
    const buffer = await readFile(join(process.cwd(), "node_modules", path));
    return `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${buffer.toString("base64")}) format("woff2");font-weight:${weight};font-style:${style};font-display:block}`;
  }));
  if(includeArabic){
    const buffer=await readFile(join(process.cwd(),"public/fonts/NotoNaskhArabic-Regular.ttf"));
    existing.push(`@font-face{font-family:"Arabic";src:url(data:font/ttf;base64,${buffer.toString("base64")}) format("truetype");font-weight:400;font-display:block}`);
  }
  return existing;
};

// Contiguous chapters of the same study-edition book share a flowing
// spread. A chapter opener and its locator travel with its first verse,
// so a short final fragment does not force two mostly empty pages.
function flowingStudySections(input:PrintSection[]):PrintSection[]{
  const output:PrintSection[]=[];
  for(const section of input){
    const study=section.studyFacing;
    if(!study?.flowing||!section.chapter||!study.rows.length){output.push(section);continue;}
    const rows=study.rows.map((row,i)=>({...row,chapter:section.chapter,chapterOpening:i===0,left:{...row.left,chapter:section.chapter},right:{...row.right,chapter:section.chapter},
      ...(i===0&&section.mark?{chapterMark:section.mark}:{}),
      commentary:row.commentary.map(block=>({...block,chapter:section.chapter}))}));
    const previous=output.at(-1);
    if(previous?.studyFacing?.flowing&&previous.title===section.title&&
      previous.studyFacing.originalLanguage===study.originalLanguage&&previous.studyFacing.originalDirection===study.originalDirection&&
      (previous.studyFacing.rows.at(-1)?.chapter??0)<section.chapter){
      previous.studyFacing.rows.push(...rows);
    }else output.push({...section,studyFacing:{...study,rows}});
  }
  return output;
}
let active = 0;
export class ExportCapacityError extends Error {}
/** Something measured while laying out pages. `start` is the opening words when there is no verse. */
export type PageFinding = { kind: "overflow" | "long-note" | "gap"; title: string; chapter?: number; verse?: string; start?: string; page: number };
export async function composeProjectPdf(sections: PrintSection[], options: ExportOptions, allowOutOfRange = false, markPreview = false) {
  if (active >= 1) throw new ExportCapacityError("Another export is running. Try again shortly.");
  active++;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    const includeArabic=/\p{Script=Arabic}/u.test(JSON.stringify(sections));
    const fonts = await fontCSS(includeArabic,sections.some(section=>section.studyFacing?.flowing));
    const customPath = process.env.DRASHX_CHROMIUM_PATH;
    browser = await chromium.launch({
      executablePath: customPath || await serverChromium.executablePath(),
      args: customPath ? ["--no-sandbox", "--disable-dev-shm-usage"] : serverChromium.args,
      headless: true,
      timeout: 25000,
    });
    const page = await browser.newPage({offline: true, javaScriptEnabled: true});
    await page.route("**/*", route => route.abort());
    await page.emulateMedia({media:"print"});
    const flowing=sections.some(section=>section.studyFacing?.flowing);
    // Start large dense study books in a conservative estimated gutter band
    // to avoid repeating a full pagination run. The measured page count
    // still increases the gutter whenever necessary.
    let band=1;
    if(flowing){
      const initial=hardcoverPreset(options.trim,options.margins,1);
      const words=(block:PrintBlock)=>[block.html,...block.notes].reduce((total,value)=>total+(value.replace(/<[^>]*>/gu," ").match(/\S+/gu)?.length??0),0);
      let count=0;
      for(const section of sections){
        count+=section.blocks.reduce((total,b)=>total+words(b),0);
        for(const row of section.studyFacing?.rows??[])count+=words(row.left)+words(row.right)+row.commentary.reduce((total,b)=>total+words(b),0);
      }
      const area=(initial.widthIn-initial.outsideIn-initial.gutterIn)*(initial.heightIn-initial.topIn-initial.bottomIn);
      band=Math.max(1,Math.floor(count/(500*Math.max(.35,area/54))));
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const size = hardcoverPreset(options.trim, options.margins, band);
      await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<style>${fonts.join("")}
@page{size:${size.widthIn}in ${size.heightIn}in;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;color:#000;background:#fff;font:10.5pt/14.5pt "Latin","Hebrew","Greek polytonic","Greek","Arabic",serif}
.sheet{width:calc(${size.widthIn}in - 1px);height:calc(${size.heightIn}in - 1px);padding:${size.topIn}in ${size.outsideIn}in ${size.bottomIn}in ${size.gutterIn}in;display:flex;flex-direction:column;break-after:page;overflow:hidden}
.sheet.even{padding-left:${size.outsideIn}in;padding-right:${size.gutterIn}in}
.sheet:last-child{break-after:auto}
${markPreview?'.sheet{position:relative}.sheet:after{content:"Preview";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 72pt/1 "Latin",serif;color:#000;opacity:.12;transform:rotate(-35deg);pointer-events:none}\n':""}.flow{flex:1;min-height:0;overflow-wrap:anywhere}
.running,.folio{font-size:8.5pt;line-height:11.5pt;flex-shrink:0}
.running{font-variant:small-caps;display:flex;justify-content:space-between;margin-bottom:6pt}
.folio{text-align:center;margin-top:6pt}
.footnotes{flex-shrink:0;font-size:8.5pt;line-height:11.5pt;margin-top:7pt;padding-top:3pt;border-top:.5pt solid #000;columns:${options.footnoteColumns};column-gap:14pt}
.footnotes:empty{display:none}
.footnote{margin-bottom:2pt;break-inside:avoid}
sup{font-size:8.5pt;line-height:0;margin-left:1pt}
h1,h2,h3,h4,p,ul,ol,blockquote{margin:0 0 5pt}
h1{font-size:21pt;line-height:26pt;margin-bottom:12pt}
h3{font-size:12pt}
h2.article-section-title{font-size:14pt;line-height:19pt;margin:8pt 0 5pt}
.article-table{width:100%;table-layout:fixed;border-collapse:collapse;margin:0 0 7pt;font-size:9.5pt;line-height:12.5pt}
.article-table th,.article-table td{border:.5pt solid #000;padding:3pt 4pt;vertical-align:top;text-align:start}
.article-table th{font-weight:700}
.article-table p{margin:0 0 3pt}
.article-table p:last-child{margin-bottom:0}
.title-page{padding-top:.75in;text-align:center}
.verse{display:grid;grid-template-columns:25pt minmax(0,1fr);gap:3pt;margin-bottom:4pt}
.verse-number{font-size:9pt}
.inline-passage{margin:0;padding:4pt 0;font-size:12pt;line-height:16pt}
.inline-passage-start{border-top:.75pt solid #111;padding-top:6pt;margin-top:7pt}
.inline-passage-end{border-bottom:.75pt solid #111;padding-bottom:6pt;margin-bottom:7pt}
.inline-passage-ref{font-size:10pt;font-weight:600;line-height:15pt;margin:0 0 5pt}
.inline-quote-mark{font-size:26pt;line-height:0;vertical-align:-5pt;margin-right:4pt}
.inline-passage-verse{display:grid;grid-template-columns:23pt minmax(0,1fr);gap:4pt}
.inline-passage .scripture>p{margin-bottom:3pt;font-size:12pt;line-height:16pt}
.inline-passage .scripture>.original{font-size:14pt;line-height:19pt}
.inline-commentary-reference,.inline-note-range{font-size:9pt;font-weight:600}
.inline-commentary>span:first-child{display:inline}
.inline-commentary>span+.prose{display:inline}
.inline-commentary>span+.prose:after{content:"";display:block}
.scripture,.parallel{min-width:0}
.parallel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10pt}
.original{font-size:12.5pt;line-height:18pt}
[lang=he]{font-family:"Hebrew","Latin",serif}
[lang=grc]{font-family:"Greek polytonic","Greek","Latin",serif}
[lang|=ar],[lang|=fa],[lang|=ur]{font-family:"Arabic","Latin",serif}
.commentary{columns:${options.commentaryColumns};column-gap:12pt;margin-bottom:4pt}
.sidenote{background:#eee;border:.5pt solid #666;padding:5pt}
.reference{border-top:.5pt solid #000;padding-top:3pt}
.study-commentary{border-top:.5pt solid #000;padding-top:6pt;margin-top:6pt;columns:${options.commentaryColumns};column-gap:12pt;font-size:9.75pt;line-height:13pt}
.study-commentary .commentary{columns:1;break-inside:auto}
.study-commentary .reference{border-top:0;padding-top:0;break-after:avoid}
.study-commentary .commentary>span:first-child{display:inline-block;max-width:100%;break-inside:avoid;break-after:avoid-column}
.study-commentary .commentary strong{break-inside:avoid}
.study-commentary .prose{orphans:2;widows:2}
.study-commentary:empty{display:none}
.study-continuation{font-size:9pt;margin-bottom:4pt;font-weight:600}
.study-scripture{margin-bottom:4pt;line-height:15pt;overflow-wrap:anywhere}
.study-scripture[dir=rtl]{text-align:right}
.study-scripture[lang=he]{font-size:12pt;line-height:18pt}
.study-flow-verse{display:inline;min-height:0!important}
.study-verse-num{font:700 8pt/0 "Latin",serif;vertical-align:super;margin-inline-end:2pt;unicode-bidi:isolate;direction:ltr}
.study-chapter-heading span{font-size:21pt;font-weight:600}
.study-chapter-heading strong{font-size:34pt;line-height:38pt}
/* Openly licensed, sans-serif study edition inspired by compact print
   commentary: dense comparable text, inline lemmas, quiet italic notes. */
.study-sheet{font-family:"Study Latin","Study Hebrew","Study Greek Extended","Study Greek","Arabic",sans-serif;font-size:9pt;line-height:12pt}
.study-sheet .running{font-variant:normal;font-weight:700;text-transform:uppercase;font-size:10pt;line-height:13pt;margin-bottom:13pt}
.study-sheet .study-scripture{font-size:10pt;line-height:13.6pt;margin-bottom:6pt}
.study-sheet .study-scripture[lang=he]{font-family:"Study Hebrew","Hebrew",sans-serif;font-size:13.25pt;line-height:18pt}
.study-sheet .study-scripture:empty{display:none}
.study-sheet .study-scripture[lang=grc]{font-family:"Study Greek Extended","Study Greek","Study Latin",sans-serif;font-size:10pt;line-height:13.6pt}
.study-sheet [lang=he]{font-family:"Study Hebrew","Hebrew",sans-serif}
.study-sheet [lang=grc]{font-family:"Study Greek Extended","Study Greek","Study Latin",sans-serif}
.study-sheet .study-chapter-num{font:700 20pt/1 "Study Latin",sans-serif;vertical-align:baseline;margin-inline-end:4pt;unicode-bidi:isolate}
.study-sheet .study-verse-num{font-family:"Study Latin",sans-serif;font-size:7.3pt}
.study-sheet .study-commentary{font-size:8.4pt;line-height:11.4pt;column-gap:25pt;border-top:.5pt solid #000;padding-top:7pt;margin-top:7pt}
.study-sheet .commentary{margin-bottom:7pt}
.study-sheet .study-reference{font-weight:700}
.study-sheet .study-commentary .commentary>span:first-child{display:inline;max-width:none}
.study-sheet .study-commentary .commentary>span:not(.study-reference):after{content:" — "}
.study-sheet .study-commentary .commentary>span+p{display:inline}
.study-sheet .study-commentary .commentary>span+p:after{content:"";display:block}
.study-sheet .study-commentary .study-callout{background:#f3f3f3;border:.5pt dotted #666;padding:7pt;break-inside:avoid}
.study-sheet .footnotes{font-family:"Study Latin","Study Hebrew","Study Greek Extended","Study Greek",sans-serif;font-size:7.5pt;line-height:10.1pt;font-style:italic;color:#555;column-gap:25pt}
.study-sheet .footnotes sup{font-size:6.5pt}
.study-sheet .folio{font-size:8pt;color:#666}
.facing-line{display:flow-root;min-width:0}
.source{padding-left:18pt;text-indent:-18pt}
.locator{display:flex;justify-content:space-between;gap:10pt;margin-bottom:2pt}
.locator.depth-2{padding-left:14pt}
.locator span:first-child{min-width:0}
.locator span:last-child{flex:none;min-width:28pt;max-width:60%;text-align:right}
.contents-sheet .locator{font-size:10pt;line-height:11.75pt;margin-bottom:.5pt}
.contents-sheet h1{margin-bottom:7pt}
.contents-sheet .toc-group{font-size:13pt;line-height:16pt;margin:9pt 0 4pt;border-bottom:.5pt solid #aaa;padding-bottom:2pt}
.contents-sheet .toc-book{font-size:11pt;line-height:14pt;margin:5pt 0 3pt}
.facing-language{font-size:9pt;text-transform:uppercase;margin-bottom:12pt}
${researchPrintCss}
${paragraphStyleCss(options.paragraphStyles,"pt")}
</style><body><span style="position:absolute;visibility:hidden"><b>Latin</b> <bdi lang="he">עִבְרִית</bdi> <bdi lang="grc">ἄνθρωπος</bdi>${includeArabic?'<bdi lang="ar" dir="rtl">العربية</bdi>':""}</span><main id="pages"></main></body></html>`,{waitUntil:"load",timeout:15000});
      await page.evaluate(async () => {
        // The first sheet is measured after this callback. Load every
        // embedded face now, including study fonts absent from the initial
        // hidden specimen, so a one-pass export cannot paginate fallback
        // glyphs and reflow after Chromium swaps in the real typeface.
        await Promise.all(Array.from(document.fonts,face=>face.load()));
        await document.fonts.ready;
      });
      const {pageCount, findings, tooMany} = await page.evaluate(input => {
        const pages = document.querySelector("#pages")!;
        // Closed sheets never participate in another fit decision. Keep only
        // the current two sheets attached while measuring a long manuscript;
        // reinsert closed sheets in order before resolving locators/printing.
        // This avoids relayout of hundreds of finished pages for every note.
        const completed=document.createDocumentFragment();
        let physical = 0, roman = 0, arabic = 0;
        const findings: PageFinding[] = [];
        // Printed page labels where each contents or index entry occurs, in page order.
        const located = new Map<string, string[]>();
        const helpers = {
        locate(marks: string[] | undefined, label: string) {
          if (label) for (const mark of marks ?? []) {
            const pages = located.get(mark) ?? [];
            if (!pages.includes(label)) located.set(mark, [...pages, label]);
          }
        },
        // 4, 5, 6, 9 prints as 4–6, 9. Roman and arabic runs never merge.
        pageList(labels: string[]) {
          const out: string[] = [];
          for (let i = 0; i < labels.length; i++) {
            let end = i;
            while (Number(labels[end + 1]) === Number(labels[end]) + 1) end++;
            out.push(end > i ? `${labels[i]}\u2013${labels[end]}` : labels[i]);
            i = end;
          }
          return out.join(", ");
        },
        fill(root: ParentNode) {
          for (const slot of root.querySelectorAll<HTMLElement>("[data-pages]")) {
            const labels = located.get(slot.dataset.pages!) ?? [];
            if (labels.length) slot.textContent = this.pageList(labels);
          }
        },
        toRoman(n: number) {
          let result = "";
          for (const [value, letter] of [[100,"c"],[90,"xc"],[50,"l"],[40,"xl"],[10,"x"],[9,"ix"],[5,"v"],[4,"iv"],[1,"i"]] as const) {
            while(n >= value) { result += letter; n -= value; }
          }
          return result;
        },
        alpha(n: number): string {
          return n <= 26 ? String.fromCharCode(64 + n) : this.alpha(Math.floor((n - 1)/26)) + this.alpha(((n - 1) % 26)+1);
        },
        make(section: PrintSection, opening: boolean, blank = false) {
          const paper = document.createElement("article");
          paper.className = ++physical % 2 === 0 ? "sheet even" : "sheet";
          if(section.studyFacing?.flowing)paper.classList.add("study-sheet");
          if(section.title==="Contents"&&section.blocks.some(b=>b.lead?.includes('class="toc-group"')))paper.classList.add("contents-sheet");
          const running = document.createElement("header");
          running.className="running";
          const title = document.createElement("span");
          title.textContent = section.title;
          const range = document.createElement("span");
          if ((!opening || section.studyFacing?.flowing) && !blank) running.append(title,range);
          const flow = document.createElement("div");
          flow.className="flow";
          const notes = document.createElement("div");
          notes.className="footnotes";
          const folio = document.createElement("footer");
          folio.className="folio";
          const number = blank || section.folio === "none" ? "" : section.folio === "roman" ? this.toRoman(++roman) : String(++arabic);
          // Reserve the same bottom space on chapter openers even when the folio is suppressed.
          folio.textContent = opening && section.chapter && !section.studyFacing?.flowing ? "\u00a0" : number;
          paper.append(running,flow,notes,folio);
          pages.append(paper);
          while(pages.childElementCount>2)completed.append(pages.firstElementChild!);
          if (opening && !blank && section.mark) this.locate([section.mark], number);
          return {flow, notes, range, label:number, first:"", last:""};
        },
        };
        type Sheet = ReturnType<typeof helpers.make>;
        // Thrown inside the page to stop laying out; the reasons travel back as findings.
        const oversized = "oversized", overlong = "overlong";
        // Browser-executed helpers are object methods so this callback remains
        // self-contained when Playwright serializes it after compilation.
        type Spread = {left: Sheet; right: Sheet};
        const ops = {
        limit() {
          if (physical > 900) throw new Error(overlong);
        },
        append(sheet: Sheet, section: PrintSection, block?: PrintBlock, withLead = true, facing = false) {
          const content = document.createElement("div");
          if (facing) content.className = "facing-line";
          if (block) content.innerHTML = (withLead ? block.lead ?? "" : "") + block.html;
          // Indexes come last, so their pages are known now and take part in line breaking.
          helpers.fill(content);
          const noteNodes = (block?.notes ?? []).map((note,i) => {
            const letteredVerse=Boolean(section.studyFacing?.flowing&&block?.html.startsWith('<span class="study-verse">')||section.inlinePassages&&block?.html.startsWith('<blockquote class="inline-passage'));
            const verseNotes=sheet.notes.querySelectorAll("[data-study-verse-note]").length;
            const ordinal=(section.studyFacing?.flowing||section.inlinePassages)
              ? (letteredVerse?verseNotes:sheet.notes.childElementCount-verseNotes)+1
              : sheet.notes.childElementCount+1;
            const glyph=letteredVerse?helpers.alpha(ordinal).toLowerCase():section.chapter?String(ordinal):helpers.alpha(ordinal);
            const item = document.createElement("div");
            item.className="footnote";
            if(letteredVerse)item.setAttribute("data-study-verse-note","");
            const index = document.createElement("sup");
            index.textContent=glyph;
            if(section.studyFacing&&block?.verse){item.dataset.noteVerse=block.verse;if(block.chapter)item.dataset.noteChapter=String(block.chapter);}
            const body = document.createElement("span");
            body.innerHTML=note;
            item.append(index," ",body);
            const marker = content.querySelector(`[data-note="${i}"]`);
            if (marker) marker.textContent = glyph;
            sheet.notes.append(item);
            return item;
          });
          sheet.flow.append(content);
          return {content, noteNodes, undo() { content.remove(); noteNodes.forEach(node=>node.remove()); }};
        },
        range(sheet:Sheet,section:PrintSection,verse?:string) {
          if (!verse) return;
          sheet.first ||= verse;
          sheet.last = verse;
          sheet.range.textContent = `${section.chapter}/${sheet.first}${sheet.first === sheet.last ? "" : "-" + sheet.last}`;
        },
        report(kind:PageFinding["kind"],section:PrintSection,block?:PrintBlock,page=physical) {
          const probe=document.createElement("div");
          if(!block?.verse)probe.innerHTML=block?.html??"";
          const start=(probe.textContent??"").replace(/\s+/gu," ").trim().slice(0,60);
          const row:PageFinding={kind,title:section.title,page,...((block?.chapter??section.chapter)?{chapter:block?.chapter??section.chapter}:{}),...(block?.verse?{verse:block.verse}:start?{start}:{})};
          // Facing pages repeat the same notes on both sides.
          if(!findings.some(old=>old.kind===kind&&old.title===row.title&&old.chapter===row.chapter&&old.verse===row.verse&&old.start===row.start))findings.push(row);
        },
        // A note never breaks across columns, so its height is what it takes from the page.
        measureNotes(sheet:Sheet,section:PrintSection,block:PrintBlock|undefined,items:HTMLElement[]) {
          const style=getComputedStyle(sheet.flow.parentElement!);
          const room=sheet.flow.parentElement!.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
          if(items.some(item=>item.getBoundingClientRect().height>room/4))this.report("long-note",section,block);
        },
        // Call before starting a new page: how much of this one stays empty.
        measureGap(sheet:Sheet,section:PrintSection,block?:PrintBlock,page=physical) {
          const last=sheet.flow.lastElementChild;
          if(!last)return;
          const box=sheet.flow.getBoundingClientRect();
          if(box.bottom-last.getBoundingClientRect().bottom>sheet.flow.parentElement!.clientHeight/3)this.report("gap",section,block,page);
        },
        fits(sheet:Sheet) { return sheet.flow.scrollHeight <= sheet.flow.clientHeight + 1; },
        newSpread(section:PrintSection,opening:boolean):Spread {
          const left=helpers.make(section,opening), right=helpers.make(section,opening);
          this.limit();
          return {left,right};
        },
        placeFacing(section:PrintSection,spread:Spread,row:PrintFacingRow) {
          const l = this.append(spread.left,section,row.left,true,true);
          const r = this.append(spread.right,section,row.right,true,true);
          // The two facing pages are one pagination decision. Reserve the
          // taller annotation footer on both sides before testing the pair.
          const notes = [spread.left.notes, spread.right.notes] as const;
          const previousNoteHeights = notes.map(node => node.style.minHeight);
          if (row.left?.notes.length || row.right?.notes.length) {
            notes.forEach(node => { node.style.minHeight = ""; });
            const noteHeight = Math.max(...notes.map(node => node.getBoundingClientRect().height));
            notes.forEach(node => { node.style.minHeight = `${noteHeight}px`; });
          }
          const height = Math.max(l.content.getBoundingClientRect().height,r.content.getBoundingClientRect().height);
          l.content.style.minHeight = r.content.style.minHeight = `${height}px`;
          if (!this.fits(spread.left) || !this.fits(spread.right)) {
            l.undo(); r.undo();
            notes.forEach((node, i) => { node.style.minHeight = previousNoteHeights[i]; });
            return false;
          }
          this.measureNotes(spread.left,section,row.left,l.noteNodes);
          this.measureNotes(spread.right,section,row.right,r.noteNodes);
          this.range(spread.left,section,row.verse);
          helpers.locate(row.left?.marks, spread.left.label);
          helpers.locate(row.right?.marks, spread.right.label);
          this.range(spread.right,section,row.verse);
          return true;
        },
        placeBlock(section:PrintSection,sheet:Sheet,block:PrintBlock,withLead=true) {
          const inserted = this.append(sheet,section,block,withLead);
          if (!this.fits(sheet)) { inserted.undo(); return false; }
          this.measureNotes(sheet,section,block,inserted.noteNodes);
          this.range(sheet,section,block.verse);
          helpers.locate(block.marks, sheet.label);
          return true;
        },
        // A table that does not fit continues on the next page between rows, with its headings repeated.
        tableRows(block:PrintBlock) {
          if(!block.html.startsWith('<table class="article-table"'))return 0;
          const box=document.createElement("div");
          box.innerHTML=block.html;
          return box.querySelectorAll("tbody>tr").length;
        },
        tablePart(block:PrintBlock,from:number,count:number):PrintBlock {
          const box=document.createElement("div");
          box.innerHTML=block.html;
          box.querySelectorAll("tbody>tr").forEach((row,index)=>{if(index<from||index>=from+count)row.remove();});
          // A heading's footnote prints once, on the page where the table starts.
          if(from)box.querySelectorAll("thead [data-note]").forEach(marker=>marker.remove());
          const notes=[...box.querySelectorAll<HTMLElement>("[data-note]")].map((marker,index)=>{
            const note=block.notes[Number(marker.dataset.note)];
            marker.dataset.note=String(index);
            return note;
          });
          return {html:box.innerHTML,notes,...(from?{}:{lead:block.lead,marks:block.marks})};
        },
        placeTable(section:PrintSection,sheet:Sheet,block:PrintBlock,total:number):Sheet {
          let from=0;
          while(from<total){
            let fit=0,most=total-from;
            while(fit<most){
              const count=Math.ceil((fit+most)/2),trial=this.append(sheet,section,this.tablePart(block,from,count));
              if(this.fits(sheet))fit=count;else most=count-1;
              trial.undo();
            }
            if(fit){
              this.placeBlock(section,sheet,this.tablePart(block,from,fit));
              from+=fit;
              if(from===total)break;
            }else if(sheet.flow.childElementCount)this.measureGap(sheet,section,block);
            else{
              // One row taller than a page cannot be split.
              this.report("overflow",section,this.tablePart(block,from,1));
              from++;
              continue;
            }
            sheet=helpers.make(section,false);
            this.limit();
          }
          return sheet;
        },
        };
        let tooMany = false;
        let at: [PrintSection, PrintBlock?] | undefined;
        try {
        for (const section of input) {
          at = [section];
          if (section.studyFacing) {
            // One English-left/Hebrew-right spread, with aligned scripture
            // rows and a nonduplicated commentary stream flowing across the
            // two bottom areas. English notes stay under their markers.
            if(physical % 2 === 0)helpers.make(section,true,true);
            let spread=ops.newSpread(section,true);
            let leftBox=document.createElement("div"),rightBox=document.createElement("div");
            let leftText=document.createElement("div"),rightText=document.createElement("div");
            let accepted:PrintBlock[]=[],selectedSplit=0;
            const study={
              boxes(){
                leftBox=document.createElement("div");rightBox=document.createElement("div");
                leftBox.className="study-commentary";rightBox.className="study-commentary";
                leftText=document.createElement("div");rightText=document.createElement("div");
                if(section.studyFacing?.flowing){
                  leftText.className=rightText.className="study-scripture";
                  leftText.lang="en";leftText.dir="ltr";
                  rightText.lang=section.studyFacing.originalLanguage??"und";
                  rightText.dir=section.studyFacing.originalDirection??"ltr";

                  spread.left.flow.append(leftText);spread.right.flow.append(rightText);
                }
                spread.left.flow.append(leftBox);spread.right.flow.append(rightBox);
              },
              commit(){
                // Every note on the finished spread, with the verse it belongs to.
                for(const sheet of [spread.left,spread.right])for(const item of sheet.notes.querySelectorAll<HTMLElement>("[data-note-verse]")){
                  ops.measureNotes(sheet,section,{html:"",notes:[],verse:item.dataset.noteVerse,chapter:item.dataset.noteChapter?Number(item.dataset.noteChapter):section.chapter},[item]);
                }
                for(const b of accepted.slice(0,selectedSplit))helpers.locate(b.marks,spread.left.label);
                for(const b of accepted.slice(selectedSplit))helpers.locate(b.marks,spread.right.label);
              },
              next(){
                this.commit();
                spread=ops.newSpread(section,false);
                accepted=[];selectedSplit=0;
                this.boxes();
              },
              clear(box:HTMLElement,sheet:Sheet){
                box.replaceChildren();
                sheet.notes.querySelectorAll("[data-study-commentary-note]").forEach(el=>el.remove());
              },
              fill(box:HTMLElement,sheet:Sheet,blocks:PrintBlock[]){
                this.clear(box,sheet);
                const first=blocks[0];
                if(first?.verse&&!first.html.startsWith('<h4 class="reference">')&&!first.html.includes('class="study-reference"')){
                  const mark=document.createElement("h4");
                  mark.className="reference";
                  mark.textContent=section.title+" "+(first.chapter??section.chapter)+":"+first.verse+" (continued)";
                  box.append(mark);
                }
                for(const block of blocks){
                  const inserted=ops.append(sheet,section,block);
                  box.append(inserted.content);
                  for(const node of inserted.noteNodes)node.setAttribute("data-study-commentary-note","");
                }
              },
              layout(blocks:PrintBlock[]){
                let chosen=-1,best=Infinity;
                // A split moves an ordered prefix from right to left. Search
                // the measured fit boundary instead of rebuilding every
                // possible split for every verse of a long book.
                let low=0,high=blocks.length;
                while(low<=high){
                  const split=Math.floor((low+high)/2);
                  this.fill(leftBox,spread.left,blocks.slice(0,split));this.fill(rightBox,spread.right,blocks.slice(split));
                  const leftFits=ops.fits(spread.left),rightFits=ops.fits(spread.right);
                  if(!leftFits&&!rightFits){break;}
                  if(!leftFits){high=split-1;continue;}
                  if(!rightFits){low=split+1;continue;}
                  const leftHeight=leftBox.getBoundingClientRect().height;
                  const rightHeight=rightBox.getBoundingClientRect().height;
                  const leftRoom=Math.max(1,spread.left.flow.clientHeight-leftBox.offsetTop+spread.left.flow.offsetTop);
                  const rightRoom=Math.max(1,spread.right.flow.clientHeight-rightBox.offsetTop+spread.right.flow.offsetTop);
                  const delta=leftHeight/leftRoom-rightHeight/rightRoom,score=Math.abs(delta);
                  if(score<best){best=score;chosen=split;}
                  if(delta>0)high=split-1;else if(delta<0)low=split+1;else break;
                }
                // A CSS column can shift unexpectedly around an unbreakable
                // note. Preserve the exhaustive correctness fallback.
                if(chosen<0){
                  for(let split=0;split<=blocks.length;split++){
                  this.fill(leftBox,spread.left,blocks.slice(0,split));this.fill(rightBox,spread.right,blocks.slice(split));
                  if(!ops.fits(spread.left)||!ops.fits(spread.right))continue;
                  // Balance against each page's remaining area, out of which
                  // the English page has reserved its own translation notes.
                  const leftHeight=leftBox.getBoundingClientRect().height;
                  const rightHeight=rightBox.getBoundingClientRect().height;
                  const leftRoom=Math.max(1,spread.left.flow.clientHeight-leftBox.offsetTop+spread.left.flow.offsetTop);
                  const rightRoom=Math.max(1,spread.right.flow.clientHeight-rightBox.offsetTop+spread.right.flow.offsetTop);
                  const score=Math.abs(leftHeight/leftRoom-rightHeight/rightRoom);
                  if(score<best){best=score;chosen=split;}
                }
                }
                if(chosen<0){this.clear(leftBox,spread.left);this.clear(rightBox,spread.right);return false;}
                this.fill(leftBox,spread.left,blocks.slice(0,chosen));this.fill(rightBox,spread.right,blocks.slice(chosen));
                selectedSplit=chosen;
                return true;
              },
              verse(row:NonNullable<PrintSection["studyFacing"]>["rows"][number]){
                this.clear(leftBox,spread.left);this.clear(rightBox,spread.right);
                const l=ops.append(spread.left,section,row.left,true,true);
                const r=ops.append(spread.right,section,row.right,true,true);
                if(section.studyFacing?.flowing){
                  const lastHeight=leftText.style.minHeight;
                  l.content.className=r.content.className="study-flow-verse";
                  if(row.chapterOpening&&row.chapter){
                    for(const target of [l.content,r.content]){
                      const number=document.createElement("span");
                      number.className="study-chapter-num";number.textContent=String(row.chapter);
                      target.prepend(number," ");
                      // A chapter can share the physical spread, but never
                      // run into the preceding chapter's final verse.
                      if(leftText.childElementCount)target.prepend(document.createElement("br"));
                    }
                  }
                  l.content.append(" ");r.content.append(" ");
                  leftText.append(l.content);rightText.append(r.content);
                  leftText.style.minHeight=rightText.style.minHeight="";
                  const height=Math.max(leftText.getBoundingClientRect().height,rightText.getBoundingClientRect().height);
                  leftText.style.minHeight=rightText.style.minHeight=height+"px";
                  return {undo(){l.undo();r.undo();leftText.style.minHeight=rightText.style.minHeight=lastHeight;}};
                }
                spread.left.flow.insertBefore(l.content,leftBox);
                spread.right.flow.insertBefore(r.content,rightBox);
                const height=Math.max(l.content.getBoundingClientRect().height,r.content.getBoundingClientRect().height);
                l.content.style.minHeight=r.content.style.minHeight=height+"px";
                return {undo(){l.undo();r.undo();}};
              },
              range(row:NonNullable<PrintSection["studyFacing"]>["rows"][number]){
                if(section.studyFacing?.flowing&&row.chapter){
                  for(const sheet of [spread.left,spread.right]){
                    const ref=String(row.chapter)+"/"+row.left.verse;
                    sheet.first||=ref;sheet.last=ref;
                    const same=sheet.first.split("/")[0]===String(row.chapter);
                    sheet.range.textContent=sheet.first===ref?ref:sheet.first+"–"+(same?row.left.verse:ref);
                  }
                  if(row.chapterMark)helpers.locate([row.chapterMark],spread.left.label);
                }else{
                  ops.range(spread.left,section,row.left.verse);ops.range(spread.right,section,row.right.verse);
                }
                helpers.locate(row.left.marks,spread.left.label);helpers.locate(row.right.marks,spread.right.label);
              },
              placePrefix(row:NonNullable<PrintSection["studyFacing"]>["rows"][number],allowEmpty:boolean){
                  const v=this.verse(row);
                  for(let count=row.commentary.length-1;count>=0;count--){
                    if(count===0&&row.commentary.length&&!allowEmpty)break;
                    const combined=[...accepted,...row.commentary.slice(0,count)];
                    if(this.layout(combined)){
                      accepted=combined;this.range(row);return count;
                    }
                  }
                  v.undo();this.layout(accepted);return -1;
              },
              tryRow(row:NonNullable<PrintSection["studyFacing"]>["rows"][number]){
                const v=this.verse(row);
                const combined=[...accepted,...row.commentary];
                if(this.layout(combined)){
                  accepted=combined;this.range(row);return true;
                }
                v.undo();this.layout(accepted);return false;
              }
            };
            if(!section.studyFacing.flowing&&!ops.placeFacing(section,spread,section.studyFacing.opener))throw new Error(oversized);
            study.boxes();
            for(const row of section.studyFacing.rows){
              at=[section,row.left];
              if(study.tryRow(row))continue;
              if(section.studyFacing.flowing){
                // Do not eject an entire annotated verse merely because its
                // last commentary paragraph will not fit. Keep the verse and
                // as much sequential commentary as fits, carrying the rest
                // into the following spread. A continuation can share that
                // spread with subsequent verses if space permits.
                let count=study.placePrefix(row,!spread.left.first);
                if(count<0&&spread.left.first){
                  study.next();
                  if(study.tryRow(row))continue;
                  count=study.placePrefix(row,true);
                }
                if(count<0)throw new Error(oversized);
                let pending=row.commentary.slice(count);
                while(pending.length){
                  study.next();
                  study.range(row);
                  let taken=pending.length;
                  while(taken>0&&!study.layout(pending.slice(0,taken)))taken--;
                  if(!taken)throw new Error(oversized);
                  accepted=pending.slice(0,taken);
                  pending=pending.slice(taken);
                }
                continue;
              }
              if(spread.left.first){study.next();if(study.tryRow(row))continue;}
              const inserted=study.verse(row);
              if(!ops.fits(spread.left)||!ops.fits(spread.right)){inserted.undo();throw new Error(oversized);}
              study.range(row);
              let pending=[...row.commentary];
              while(pending.length){
                let count=pending.length;
                while(count>0&&!study.layout(pending.slice(0,count)))count--;
                if(count===0&&accepted.length)throw new Error(oversized);
                if(count){accepted=pending.slice(0,count);pending=pending.slice(count);}
                if(!pending.length)break;
                study.next();
                const heading=document.createElement("p");
                heading.className="study-continuation";
                heading.textContent=section.title+" "+section.chapter+":"+row.left.verse+" — commentary continued";
                spread.left.flow.insertBefore(heading,leftBox);
                const heading2=heading.cloneNode(true);
                spread.right.flow.insertBefore(heading2,rightBox);
                study.range(row);
                if(!study.layout([pending[0]]))throw new Error(oversized);
              }
            }
            study.commit();
            continue;
          }
          if (section.studyRows) {
            // Private study-edition sample layout: the scripture block stays
            // above one shared commentary column flow, with verse footnotes
            // in the ordinary two-column footer. Measure complete groups
            // against the actual mirrored print margins before accepting.
            let sheet = helpers.make(section,true);
            let commentBox = document.createElement("div");
            commentBox.className="study-commentary";
            for(const block of section.blocks) {
              if(!ops.placeBlock(section,sheet,block))throw new Error(oversized);
            }
            sheet.flow.append(commentBox);
            const study={
            begin(opening:boolean){
              sheet=helpers.make(section,opening);
              commentBox=document.createElement("div");
              commentBox.className="study-commentary";
              sheet.flow.append(commentBox);
            },
            insertCommentary(blocks:PrintBlock[]){
              const added=blocks.map(block=>{
                if(block.notes.length)throw new Error("Study sample commentary must preserve citations inline.");
                const el=document.createElement("div");
                el.innerHTML=(block.lead??"")+block.html;
                commentBox.append(el);
                return el;
              });
              return {undo(){added.forEach(el=>el.remove());}};
            },
            tryGroup(row:NonNullable<PrintSection["studyRows"]>[number]){
              const verse=ops.append(sheet,section,row.verse);
              sheet.flow.insertBefore(verse.content,commentBox);
              const result=this.insertCommentary(row.commentary);
              if(!ops.fits(sheet)){result.undo();verse.undo();return false;}
              ops.range(sheet,section,row.verse.verse);
              helpers.locate(row.verse.marks,sheet.label);
              return true;
            }
            };
            for(const row of section.studyRows){
              at=[section,row.verse];
              if(study.tryGroup(row))continue;
              // A page break before a group prevents orphan commentary.
              if(sheet.first){study.begin(false);ops.limit();if(study.tryGroup(row))continue;}
              // Very dense verses can have a commentary continuation. Keep
              // the source verse and its own translation footnotes together.
              const verse=ops.append(sheet,section,row.verse);
              sheet.flow.insertBefore(verse.content,commentBox);
              if(!ops.fits(sheet)){verse.undo();throw new Error(oversized);}
              ops.range(sheet,section,row.verse.verse);
              for(const block of row.commentary){
                let result=study.insertCommentary([block]);
                if(!ops.fits(sheet)){
                  result.undo();study.begin(false);ops.limit();
                  const mark=document.createElement("p");
                  mark.className="study-continuation";
                  mark.textContent=section.title+" "+section.chapter+":"+row.verse.verse+" — commentary continued";
                  sheet.flow.insertBefore(mark,commentBox);
                  ops.range(sheet,section,row.verse.verse);
                  result=study.insertCommentary([block]);
                  if(!ops.fits(sheet)){result.undo();throw new Error(oversized);}
                }
              }
            }
            continue;
          }
          if (section.facing) {
            // In a left-bound book, even physical pages are on the left and
            // odd pages on the right. Insert an unnumbered recto if needed.
            if (physical % 2 === 0) helpers.make(section,true,true);
            let spread = ops.newSpread(section,true);
            for (const row of section.facing.rows) {
              if (!ops.placeFacing(section,spread,row)) {
                const block = row.left ?? row.right;
                if (spread.left.flow.childElementCount || spread.right.flow.childElementCount) {
                  const fuller = spread.left.flow.lastElementChild ? spread.left : spread.right;
                  ops.measureGap(fuller,section,block,physical - 1);
                  spread = ops.newSpread(section,false);
                  if (ops.placeFacing(section,spread,row)) continue;
                }
                // Keep going, so every passage that cannot fit is named at once.
                ops.report("overflow",section,block);
              }
            }
            continue;
          }
          if (section.startOnRecto && physical % 2 !== 0) helpers.make(section,true,true);
          let page = helpers.make(section,true);
          for (const [blockIndex,block] of section.blocks.entries()) {
            if(block.breakBefore&&page.flow.childElementCount)page=helpers.make(section,false);
            if(block.keepWithNext&&page.flow.childElementCount&&section.blocks[blockIndex+1]){
              // Probe the quote/reference and its first commentary together. A
              // long passage can still flow across pages when it cannot fit.
              const trial=[ops.append(page,section,block)];
              let next=blockIndex+1;
              do {trial.push(ops.append(page,section,section.blocks[next]));} while(section.blocks[next++].keepWithNext&&section.blocks[next]);
              const together=ops.fits(page);
              trial.reverse().forEach(item=>item.undo());
              if(!together){ops.measureGap(page,section,block);page=helpers.make(section,false);}
            }
            if (!ops.placeBlock(section,page,block)) {
              const rows=ops.tableRows(block);
              if (rows > 1) { page = ops.placeTable(section,page,block,rows); continue; }
              if (page.flow.childElementCount > 0) {
                ops.measureGap(page,section,block);
                page = helpers.make(section,false);
              }
              if (!ops.placeBlock(section,page,block)) {
                if (!block.lead) { ops.report("overflow",section,block); continue; }
                // Keep the scope heading with the first article when possible. If a
                // full-page paragraph needs all the space, don't fail the export.
                page.flow.innerHTML = block.lead;
                page = helpers.make(section,false);
                if (!ops.placeBlock(section,page,block,false)) ops.report("overflow",section,block);
              }
            }
            ops.limit();
          }
        }
        } catch (error) {
          if (!(error instanceof Error) || error.message !== oversized && error.message !== overlong) throw error;
          tooMany = error.message === overlong;
          if (!tooMany) ops.report("overflow",...at!);
        }
        pages.prepend(completed);
        // The contents page prints before the pages it lists; its number column is already reserved.
        for (const slot of pages.querySelectorAll<HTMLElement>('[data-pages^="toc:"],[data-pages^="article-toc:"]')) slot.textContent = located.get(slot.dataset.pages!)?.[0] ?? "";
        return {pageCount: physical, findings, tooMany};
      }, flowingStudySections(sections));
      if (tooMany) throw new ExportProblem("This export is more than 900 pages. Split it into smaller chapter ranges.");
      if (findings.some(row => row.kind === "overflow")) return {pageCount, warning: null, pdf: null, findings};
      // Never shrink a previously selected gutter. That prevents a range near
      // a KDP breakpoint from oscillating between two pagination results.
      const nextBand = Math.max(band, pageCount);
      if (hardcoverPreset(options.trim, options.margins, nextBand).gutterIn !== size.gutterIn) {
        band = nextBand;
        continue;
      }
      const warning = hardcoverPageCountWarning(pageCount);
      const pdf = warning && !allowOutOfRange ? null : await page.pdf({preferCSSPageSize:true,printBackground:true});
      return { pageCount, warning, pdf, findings };
    }
    throw new ExportProblem("The preview could not be paginated. Try a smaller chapter range.");
  } finally {
    try { await browser?.close(); } finally { active--; }
  }
}
