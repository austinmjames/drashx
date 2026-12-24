import type { JSONContent } from "@tiptap/core";

// Keep existing plain-text rows unchanged. Only formatted footnotes use the
// versioned representation; no HTML is ever stored or accepted as markup.
const formatPrefix = "{{dx-footnote:v1}}";
export type FootnoteRun = { text: string; italic: boolean };

function append(runs: FootnoteRun[], text: string, italic = false) {
  if (!text) return;
  const last = runs.at(-1);
  if (last?.italic === italic) last.text += text;
  else runs.push({text, italic});
}
// This compact inline-markup representation remains readable if an older
// release shows the stored string literally. Escape only literal slashes and
// stars in marked notes; unmarked old rows are never parsed as formatting.
function encodeFormatted(runs: FootnoteRun[]) {
  return formatPrefix + runs.map(run => {
    const escaped = run.text.replaceAll("\\","\\\\").replaceAll("*","\\*");
    return run.italic ? `*${escaped}*` : escaped;
  }).join("");
}
export function footnoteRuns(body: string): FootnoteRun[] {
  if (body.startsWith(formatPrefix)) {
    const text = body.slice(formatPrefix.length);
    const runs: FootnoteRun[] = [];
    let buffer = "", italic = false, valid = true;
    for(let i=0;i<text.length;i++){
      const char=text[i];
      if(char==="\\"){
        const next=text[++i];
        if(next!=="\\"&&next!=="*"){valid=false;break;}
        buffer+=next;
      } else if(char==="*") {
        if(italic&&!buffer){valid=false;break;}
        append(runs,buffer,italic);
        buffer="";
        italic=!italic;
      } else buffer+=char;
    }
    append(runs,buffer,italic);
    // Fail closed on malformed or noncanonical markup. This also avoids
    // interpreting legacy notes that merely resemble our reserved tag.
    if(valid&&!italic&&runs.some(run=>run.italic)&&encodeFormatted(runs)===body)return runs;
  }
  return body ? [{text:body,italic:false}] : [];
}

export function footnotePlainText(body: string) {
  return footnoteRuns(body).map(run=>run.text).join("");
}

export function footnoteEditorDocument(body: string): JSONContent {
  const paragraphs: JSONContent[][] = [[]];
  for (const run of footnoteRuns(body)) {
    run.text.split(/\r\n?|\n/).forEach((text,index) => {
      if (index) paragraphs.push([]);
      if (text) paragraphs.at(-1)!.push({type:"text",text,...(run.italic ? {marks:[{type:"italic"}]} : {})});
    });
  }
  return {type:"doc",content:paragraphs.map(content=>({type:"paragraph",...(content.length ? {content} : {})}))};
}
export function serializeFootnoteDocument(doc: JSONContent): string {
  const runs: FootnoteRun[] = [];
  (doc.content ?? []).forEach((paragraph,index)=>{
    if (index) append(runs,"\n");
    for (const node of paragraph.content ?? []) {
      if (node.type === "hardBreak") append(runs,"\n");
      else if (node.type === "text") append(runs,node.text ?? "",node.marks?.some(mark=>mark.type==="italic") ?? false);
    }
  });
  while (runs.length) {
    runs[0].text=runs[0].text.trimStart();
    if (runs[0].text) break;
    runs.shift();
  }
  while (runs.length) {
    runs.at(-1)!.text=runs.at(-1)!.text.trimEnd();
    if (runs.at(-1)!.text) break;
    runs.pop();
  }
  const canonical: FootnoteRun[] = [];
  for(const run of runs) append(canonical,run.text,run.italic);
  return canonical.some(run=>run.italic)
    ? encodeFormatted(canonical)
    : canonical.map(run=>run.text).join("");
}
