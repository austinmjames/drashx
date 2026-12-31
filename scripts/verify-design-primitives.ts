import "./verify-form-field";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {dialogSurfaceClass} from "../app/components/dialog-surface";
import {actionButtonClass} from "../app/components/action-button";
import {accountControlClass} from "../app/components/account-fields";

const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
for(const token of ["bg-md-dialog","text-fg-primary","border-border-control","backdrop:bg-scrim/50","forced-colors:border-2"]){
  assert(dialogSurfaceClass.split(" ").includes(token),`Shared dialog uses ${token}`);
}
for(const file of [
  "app/components/action-confirmation.tsx",
  "app/components/manuscript-footnote-controls.tsx",
  "app/projects/[slug]/commentary/[book]/[chapter]/studio-editor-form.tsx",
  "app/projects/[slug]/export/article-selection.tsx",
  "app/components/citation-picker.tsx"
]){
  const source=read(file);
  assert(source.includes("dialogSurfaceClass"),`${file} uses the common modal surface`);
  assert(!source.includes("backdrop:bg-black/"),`${file} cannot retire theme scrim parity`);
}
for(const file of ["app/components/citation-picker.tsx","app/components/outline-editor.tsx"]){
  assert(read(file).includes("actionButtonClass("),`${file} uses the common action buttons`);
}
// A dialog left to the browser starts on its first button, usually Close, and rings it. Each one says where it starts.
for(const file of readdirSync(new URL("../app",import.meta.url),{recursive:true,encoding:"utf8"}).filter(name=>name.endsWith(".tsx"))){
  const source=read("app/"+file);
  if(source.includes("showModal()"))assert(/\.focus\(|commands\.focus|autoFocus|ReaderBrowser/.test(source),`${file} chooses where its dialog starts`);
  for(const button of source.match(/<button[^\n]*aria-label="Close[^\n]*/g)??[])assert(!/^[^>]*(?:=>[^>]*)*autoFocus/.test(button),`${file} does not start on Close`);
}
// Disabled looks the same everywhere: shared buttons bring their own gray, any other control uses one strength.
for(const file of readdirSync(new URL("../app",import.meta.url),{recursive:true,encoding:"utf8"}).filter(name=>/\.tsx?$/.test(name))){
  const source=read("app/"+file);
  assert(!/disabled:opacity-(?!50\b)/.test(source),`${file} uses the common disabled strength`);
  assert(!/(?:ButtonClass|actionButtonClass\([^)]*\))\}?(?:\+")? (?:(?!className|min-h-1|size-1)[^"`<])*disabled:opacity-/.test(source),`${file} does not fade a shared button twice`);
}
const footer=read("app/components/site-footer.tsx");
assert(!footer.includes("text-black hover:bg-md-surface-high dark:text-white"));
assert(footer.includes("text-fg-primary hover:bg-md-surface-high"));
for(const variant of ["primary","tonal","quiet","outlined"] as const){
  assert(actionButtonClass(variant,true).includes("size-11"));
  assert(actionButtonClass(variant).includes("min-h-11"));
}
assert(actionButtonClass("primary",false,true).includes("min-h-12"));
for(const state of ["disabled","aria-disabled"]){
  assert(actionButtonClass("primary",true).includes(state+":before:bg-md-secondary-container"), "Unavailable primary actions use the neutral surface");
  assert(actionButtonClass("primary",true).includes(state+":text-fg-secondary"), "Unavailable primary glyphs are neutral");
}
assert(accountControlClass.includes("focus-visible:outline-focus-ring")&&!accountControlClass.includes("outline-md-primary"));
assert(accountControlClass.includes("focus-visible:border-focus-ring"));
for(const color of ["#5f6368","#b6b9bd","#635547"]) assert(read("app/globals.css").includes("--focus-ring: "+color));
console.log("Shared Material 3 action and centered dialog visual tokens, scrim, footer, and auth sizing verified.");
