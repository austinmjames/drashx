import { researchPrintCss } from "./project-research-print";
import { paragraphStyleCss } from "./export-paragraph-styles";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import serverChromium from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { hardcoverPageCountWarning, hardcoverPreset } from "./print";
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
const fontCSS = async (includeArabic:boolean) => {
  const existing=await Promise.all(fontFaces.map(async ([name,path,weight,style="normal"]) => {
    const buffer = await readFile(join(process.cwd(), "node_modules", path));
    return `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${buffer.toString("base64")}) format("woff2");font-weight:${weight};font-style:${style};font-display:block}`;
  }));
  if(includeArabic){
    const buffer=await readFile(join(process.cwd(),"public/fonts/NotoNaskhArabic-Regular.ttf"));
    existing.push(`@font-face{font-family:"Arabic";src:url(data:font/ttf;base64,${buffer.toString("base64")}) format("truetype");font-weight:400;font-display:block}`);
  }
  return existing;
};

let active = 0;
export class ExportCapacityError extends Error {}
export async function composeProjectPdf(sections: PrintSection[], options: ExportOptions, allowOutOfRange = false) {
  if (active >= 1) throw new ExportCapacityError("Another export is running. Try again shortly.");
  active++;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    const includeArabic=/\p{Script=Arabic}/u.test(JSON.stringify(sections));
    const fonts = await fontCSS(includeArabic);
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
    let band = 1;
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
.flow{flex:1;min-height:0;overflow-wrap:anywhere}
.running,.folio{font-size:8.5pt;line-height:11.5pt}
.running{font-variant:small-caps;display:flex;justify-content:space-between;margin-bottom:6pt}
.folio{text-align:center;margin-top:6pt}
.footnotes{font-size:8.5pt;line-height:11.5pt;margin-top:7pt;padding-top:3pt;border-top:.5pt solid #000;columns:${options.footnoteColumns};column-gap:14pt}
.footnotes:empty{display:none}
.footnote{margin-bottom:2pt;break-inside:avoid}
sup{font-size:8.5pt;line-height:0;margin-left:1pt}
h1,h2,h3,h4,p,ul,ol,blockquote{margin:0 0 5pt}
h1{font-size:21pt;line-height:26pt;margin-bottom:12pt}
h3{font-size:12pt}
h2.article-section-title{font-size:14pt;line-height:19pt;margin:8pt 0 5pt}
.title-page{padding-top:.75in;text-align:center}
.verse{display:grid;grid-template-columns:25pt minmax(0,1fr);gap:3pt;margin-bottom:4pt}
.verse-number{font-size:9pt}
.scripture,.parallel{min-width:0}
.parallel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10pt}
.original{font-size:12.5pt;line-height:18pt}
[lang=he]{font-family:"Hebrew","Latin",serif}
[lang=grc]{font-family:"Greek polytonic","Greek","Latin",serif}
[lang|=ar],[lang|=fa],[lang|=ur]{font-family:"Arabic","Latin",serif}
.commentary{columns:${options.commentaryColumns};column-gap:12pt;margin-bottom:4pt}
.sidenote{background:#eee;border:.5pt solid #666;padding:5pt}
.reference{border-top:.5pt solid #000;padding-top:3pt}
.facing-line{display:flow-root;min-width:0}
.locator{display:flex;justify-content:space-between;gap:10pt;margin-bottom:2pt}
.locator.depth-2{padding-left:14pt}
.locator span:first-child{min-width:0}
.locator span:last-child{flex:none;min-width:28pt;max-width:60%;text-align:right}
.facing-language{font-size:9pt;text-transform:uppercase;margin-bottom:12pt}
${researchPrintCss}
${paragraphStyleCss(options.paragraphStyles,"pt")}
</style><body><span style="position:absolute;visibility:hidden"><b>Latin</b> <bdi lang="he">עִבְרִית</bdi> <bdi lang="grc">ἄνθρωπος</bdi>${includeArabic?'<bdi lang="ar" dir="rtl">العربية</bdi>':""}</span><main id="pages"></main></body></html>`,{waitUntil:"load",timeout:15000});
      await page.evaluate(async () => { await document.fonts.ready; });
      const pageCount = await page.evaluate(input => {
        const pages = document.querySelector("#pages")!;
        let physical = 0, roman = 0, arabic = 0;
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
          const running = document.createElement("header");
          running.className="running";
          const title = document.createElement("span");
          title.textContent = section.title;
          const range = document.createElement("span");
          if (!opening && !blank) running.append(title,range);
          const flow = document.createElement("div");
          flow.className="flow";
          const notes = document.createElement("div");
          notes.className="footnotes";
          const folio = document.createElement("footer");
          folio.className="folio";
          const number = blank || section.folio === "none" ? "" : section.folio === "roman" ? this.toRoman(++roman) : String(++arabic);
          // Reserve the same bottom space on chapter openers even when the folio is suppressed.
          folio.textContent = opening && section.chapter ? "\u00a0" : number;
          paper.append(running,flow,notes,folio);
          pages.append(paper);
          if (opening && !blank && section.mark) this.locate([section.mark], number);
          return {flow, notes, range, label:number, first:"", last:""};
        },
        };
        type Sheet = ReturnType<typeof helpers.make>;
        const oversized = "A paragraph or its footnotes are too long for one page. Shorten it or choose a larger trim.";
        // Browser-executed helpers are object methods so this callback remains
        // self-contained when Playwright serializes it after compilation.
        type Spread = {left: Sheet; right: Sheet};
        const ops = {
        limit() {
          if (physical > 900) throw new Error("This export is more than 900 pages. Split it into smaller chapter ranges.");
        },
        append(sheet: Sheet, section: PrintSection, block?: PrintBlock, withLead = true, facing = false) {
          const content = document.createElement("div");
          if (facing) content.className = "facing-line";
          if (block) content.innerHTML = (withLead ? block.lead ?? "" : "") + block.html;
          // Indexes come last, so their pages are known now and take part in line breaking.
          helpers.fill(content);
          const noteNodes = (block?.notes ?? []).map((note,i) => {
            const ordinal = sheet.notes.childElementCount+1;
            const glyph = section.chapter ? String(ordinal) : helpers.alpha(ordinal);
            const item = document.createElement("div");
            item.className="footnote";
            const index = document.createElement("sup");
            index.textContent=glyph;
            const body = document.createElement("span");
            body.innerHTML=note;
            item.append(index," ",body);
            const marker = content.querySelector(`[data-note="${i}"]`);
            if (marker) marker.textContent = glyph;
            sheet.notes.append(item);
            return item;
          });
          sheet.flow.append(content);
          return {content, undo() { content.remove(); noteNodes.forEach(node=>node.remove()); }};
        },
        range(sheet:Sheet,section:PrintSection,verse?:string) {
          if (!verse) return;
          sheet.first ||= verse;
          sheet.last = verse;
          sheet.range.textContent = `${section.chapter}/${sheet.first}${sheet.first === sheet.last ? "" : "-" + sheet.last}`;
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
          this.range(spread.left,section,row.verse);
          helpers.locate(row.left?.marks, spread.left.label);
          helpers.locate(row.right?.marks, spread.right.label);
          this.range(spread.right,section,row.verse);
          return true;
        },
        placeBlock(section:PrintSection,sheet:Sheet,block:PrintBlock,withLead=true) {
          const inserted = this.append(sheet,section,block,withLead);
          if (!this.fits(sheet)) { inserted.undo(); return false; }
          this.range(sheet,section,block.verse);
          helpers.locate(block.marks, sheet.label);
          return true;
        },
        };
        for (const section of input) {
          if (section.facing) {
            // In a left-bound book, even physical pages are on the left and
            // odd pages on the right. Insert an unnumbered recto if needed.
            if (physical % 2 === 0) helpers.make(section,true,true);
            let spread = ops.newSpread(section,true);
            for (const row of section.facing.rows) {
              if (!ops.placeFacing(section,spread,row)) {
                if (!spread.left.flow.childElementCount && !spread.right.flow.childElementCount) throw new Error(oversized);
                spread = ops.newSpread(section,false);
                if (!ops.placeFacing(section,spread,row)) throw new Error(oversized);
              }
            }
            continue;
          }
          if (section.startOnRecto && physical % 2 !== 0) helpers.make(section,true,true);
          let page = helpers.make(section,true);
          for (const block of section.blocks) {
            if (!ops.placeBlock(section,page,block)) {
              if (page.flow.childElementCount > 0) page = helpers.make(section,false);
              if (!ops.placeBlock(section,page,block)) {
                if (!block.lead) throw new Error(oversized);
                // Keep the scope heading with the first article when possible. If a
                // full-page paragraph needs all the space, don't fail the export.
                page.flow.innerHTML = block.lead;
                page = helpers.make(section,false);
                if (!ops.placeBlock(section,page,block,false)) throw new Error(oversized);
              }
            }
            ops.limit();
          }
        }
        // The contents page prints before the pages it lists; its number column is already reserved.
        for (const slot of pages.querySelectorAll<HTMLElement>('[data-pages^="toc:"]')) slot.textContent = located.get(slot.dataset.pages!)?.[0] ?? "";
        return physical;
      }, sections);
      // Never shrink a previously selected gutter. That prevents a range near
      // a KDP breakpoint from oscillating between two pagination results.
      const nextBand = Math.max(band, pageCount);
      if (hardcoverPreset(options.trim, options.margins, nextBand).gutterIn !== size.gutterIn) {
        band = nextBand;
        continue;
      }
      const warning = hardcoverPageCountWarning(pageCount);
      const pdf = warning && !allowOutOfRange ? null : await page.pdf({preferCSSPageSize:true,printBackground:true});
      return { pageCount, warning, pdf };
    }
    throw new Error("The preview could not be paginated. Try a smaller chapter range.");
  } finally {
    try { await browser?.close(); } finally { active--; }
  }
}
