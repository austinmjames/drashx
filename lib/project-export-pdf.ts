import { readFile } from "node:fs/promises";
import { join } from "node:path";
import serverChromium from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { hardcoverPageCountWarning, hardcoverPreset } from "./print";
import type { PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";

const fontFaces = [
  ["Latin", "@fontsource/noto-serif/files/noto-serif-latin-400-normal.woff2", 400],
  ["Latin", "@fontsource/noto-serif/files/noto-serif-latin-700-normal.woff2", 700],
  ["Hebrew", "@fontsource/noto-serif-hebrew/files/noto-serif-hebrew-hebrew-400-normal.woff2", 400],
  ["Greek", "@fontsource/noto-serif/files/noto-serif-greek-400-normal.woff2", 400],
  ["Greek polytonic", "@fontsource/noto-serif/files/noto-serif-greek-ext-400-normal.woff2", 400],
] as const;
const fontCSS = () => Promise.all(fontFaces.map(async ([name,path,weight]) => {
  const buffer = await readFile(join(process.cwd(), "node_modules", path));
  return `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${buffer.toString("base64")}) format("woff2");font-weight:${weight};font-display:block}`;
}));

let active = 0;
export class ExportCapacityError extends Error {}
export async function composeProjectPdf(sections: PrintSection[], options: ExportOptions, allowOutOfRange = false) {
  if (active >= 1) throw new ExportCapacityError("Another export is running. Try again shortly.");
  active++;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    const fonts = await fontCSS();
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
html,body{margin:0;padding:0;color:#000;background:#fff;font:10.5pt/14.5pt "Latin","Hebrew","Greek polytonic","Greek",serif}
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
.commentary{columns:${options.commentaryColumns};column-gap:12pt;margin-bottom:4pt}
.sidenote{background:#eee;border:.5pt solid #666;padding:5pt}
.reference{border-top:.5pt solid #000;padding-top:3pt}
</style><body><span style="position:absolute;visibility:hidden"><b>Latin</b> <bdi lang="he">עִבְרִית</bdi> <bdi lang="grc">ἄνθρωπος</bdi></span><main id="pages"></main></body></html>`,{waitUntil:"load",timeout:15000});
      await page.evaluate(async () => { await document.fonts.ready; });
      const pageCount = await page.evaluate(input => {
        const pages = document.querySelector("#pages")!;
        let physical = 0, roman = 0, arabic = 0;
        const helpers = {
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
          return {flow, notes, range, first:"", last:""};
        },
        };
        for (const section of input) {
          if (section.startOnRecto && physical % 2 !== 0) helpers.make(section,true,true);
          let page = helpers.make(section,true);
          for (const block of section.blocks) {
            const placement = {place(withLead = true) {
              const content = document.createElement("div");
              content.innerHTML = (withLead ? block.lead ?? "" : "") + block.html;
              const noteNodes = block.notes.map((note,i) => {
                const ordinal = page.notes.childElementCount+1;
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
                page.notes.append(item);
                return item;
              });
              page.flow.append(content);
              if (page.flow.scrollHeight > page.flow.clientHeight + 1) {
                content.remove();
                noteNodes.forEach(node=>node.remove());
                return false;
              }
              if (block.verse) {
                page.first ||= block.verse;
                page.last = block.verse;
                page.range.textContent = `${section.chapter}/${page.first}${page.first === page.last ? "" : "-" + page.last}`;
              }
              return true;
            }};
            if (!placement.place()) {
              const oversized = "A paragraph or its footnotes are too long for one page. Shorten it or choose a larger trim.";
              if (page.flow.childElementCount > 0) page = helpers.make(section,false);
              if (!placement.place()) {
                if (!block.lead) throw new Error(oversized);
                // Keep the scope heading with the first article when possible. If a
                // full-page paragraph needs all the space, do not make the export fail.
                page.flow.innerHTML = block.lead;
                page = helpers.make(section,false);
                if (!placement.place(false)) throw new Error(oversized);
              }
            }
            if (physical > 900) throw new Error("This export is more than 900 pages. Split it into smaller chapter ranges.");
          }
        }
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
