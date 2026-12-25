import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { DEFAULT_READER_PREFS,parseReaderPrefsInput,readerPrefsFromStored,readerPrefsInitScript,prefsAreDark,THEME_PREFERENCES } from "../lib/reader-prefs";

const css = readFileSync("app/globals.css", "utf8");
const pairs = [
  ["--md-sys-color-on-primary", "--md-sys-color-primary"],
  ["--md-sys-color-on-primary-container", "--md-sys-color-primary-container"],
  ["--md-sys-color-on-secondary-container", "--md-sys-color-secondary-container"],
  ["--text-primary", "--bg-canvas"],
  ["--text-secondary-elevated", "--bg-surface-elevated"],
  ["--text-word-affix", "--md-sys-color-dialog-surface"],
  ["--text-primary", "--md-sys-color-dialog-surface"],
] as const;
const rgb = (hex: string) => hex.slice(1).match(/../g)!.map(value => parseInt(value, 16));
const linear = (value: number) => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string) {
  const [red, green, blue] = rgb(hex).map(linear);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
for (const theme of [":root", ".dark", ':root[data-theme="sepia"]']) {
  const block = css.split(`${theme} {`)[1]?.split("\n}")[0];
  assert.ok(block, `${theme} is missing`);
  const roles = new Map([...block.matchAll(/(--[-\w]+): (#[\da-f]{6});/gi)].map(match => [match[1], match[2]]));
  function role(name: string) {
    const value = roles.get(name);
    assert.ok(value, `${theme} lacks ${name}`);
    return value;
  }
  for (const [text, surface] of pairs) {
    const values = [luminance(role(text)), luminance(role(surface))].sort((a,b)=>b-a);
    assert.ok((values[0]+0.05)/(values[1]+0.05)>=4.5,`${theme}: ${text} must contrast with ${surface}`);
  }
  const affix = rgb(role("--text-word-affix"));
  assert.ok(Math.max(...affix) - Math.min(...affix) <= 10, `${theme}: affixes must stay neutral gray`);
  const tones = [luminance(role("--text-word-affix")), luminance(role("--text-primary"))].sort((a,b)=>b-a);
  assert.ok((tones[0]+0.05)/(tones[1]+0.05)>=2.2,`${theme}: affixes must be visibly distinct from stems`);
  const channels = rgb(role("--highlight-selection"));
  assert.match(block,new RegExp("--dx-select-chevron:[^;]+%23"+role("--text-secondary").slice(1),"i"),theme+" native select chevron must follow the shared muted-text role");
  const expected=theme.includes("sepia")?{"--bg-canvas":"#f4efe6","--bg-surface":"#fbf7f0","--border-subtle":"#e2d9c8","--text-primary":"#2d241b","--text-secondary":"#635547","--md-sys-color-primary":"#1e56a0","--highlight-selection":"#efe6d5","--highlight-active-verse":"#1e56a0","--status-confirm":"#1d6e35","--status-warning":"#925400","--status-error":"#a51d2a"}:
    theme===".dark"?{"--bg-canvas":"#151617","--bg-surface":"#1c1d1f","--border-subtle":"#303235","--text-primary":"#e8eaed","--text-secondary":"#a0a3a7","--md-sys-color-primary":"#8ab4f8"}:
    {"--bg-canvas":"#f7f9fc","--bg-surface":"#ffffff","--border-subtle":"#e0e3eb","--text-primary":"#1f2937","--text-secondary":"#5f6368","--md-sys-color-primary":"#1965ce","--md-sys-color-secondary-container":"#dcdfe4"};
  // Shared blue is darkened slightly from the reference #1A73E8 in Light
  // so links and icons remain accessible on the actual tinted reading surfaces.
  for(const [name,value] of Object.entries(expected))assert.equal(role(name),value,`v2.6 §9.1 ${theme} ${name}`);
  const surfaces=["--bg-canvas","--bg-rail","--bg-surface","--bg-surface-elevated","--md-sys-color-surface-container","--md-sys-color-surface-high","--md-sys-color-dialog-surface","--highlight-selection"];
  for(const surface of surfaces)for(const text of ["--text-primary","--text-secondary","--text-word-affix","--status-confirm","--status-warning","--status-error","--md-sys-color-primary","--border-control","--focus-ring"]){
    const [a,b]=[luminance(role(text)),luminance(role(surface))].sort((a,b)=>b-a);
    assert((a+0.05)/(b+0.05)>=(text==="--border-control"||text==="--focus-ring"?3:4.5),`${theme} ${text} on ${surface}`);
  }
  if(!theme.includes("sepia"))assert.ok(Math.max(...channels) - Math.min(...channels) <= 8,`${theme}: verse selection must stay neutral`);
}
console.log("Material 3 paired text contrast and neutral verse selection passed.");

// Match persisted choices and apply the same root appearance before hydration.
for(const theme of THEME_PREFERENCES) for(const prefersDark of [false,true]){
 const prefs={...DEFAULT_READER_PREFS,theme};
 assert.deepEqual(parseReaderPrefsInput(prefs),prefs);
 assert.deepEqual(readerPrefsFromStored(prefs),prefs);
 const expected=theme==="sepia"?"sepia":theme==="dark"||(theme==="system"&&prefersDark)?"dark":"light";
 assert.equal(prefsAreDark(prefs,prefersDark),expected==="dark");
 let dark=false;const root={dataset:{theme:""},style:{colorScheme:"",setProperty(){}},classList:{toggle(name:string,value:boolean){assert.equal(name,"dark");dark=value;}}};
 runInNewContext(readerPrefsInitScript(),{localStorage:{getItem:()=>JSON.stringify(prefs)},window:{matchMedia:()=>({matches:prefersDark})},document:{documentElement:root}});
 assert.equal(root.dataset.theme,expected);assert.equal(dark,expected==="dark");
 assert.equal(root.style.colorScheme,expected==="dark"?"dark":"light");
}
assert.equal(DEFAULT_READER_PREFS.theme,"system");
assert.equal(parseReaderPrefsInput({...DEFAULT_READER_PREFS,theme:"invalid"}),null);
assert.equal(readerPrefsFromStored({...DEFAULT_READER_PREFS,theme:"invalid"})?.theme,"system");
console.log("Light/Sepia/Dark v2.6 palette, accessible roles, stored preferences, invalid fallback and pre-paint mode parity PASS");
