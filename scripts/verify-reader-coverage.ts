import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chooseCoverageColor,COVERAGE_COLORS,DEFAULT_COVERAGE,parseCoverage,readCoverage,resolveCoverageColor} from "../lib/reader-coverage";
import {DEFAULT_READER_PREFS,parseReaderPrefsInput,readerPrefsFromStored} from "../lib/reader-prefs";
assert.deepEqual(readCoverage(null),DEFAULT_COVERAGE);
assert.deepEqual(parseCoverage(DEFAULT_COVERAGE),DEFAULT_COVERAGE);
assert.equal(resolveCoverageColor("commentary","default"),"blue");
assert.equal(resolveCoverageColor("translation","default"),"slate");
const swapped=chooseCoverageColor(DEFAULT_COVERAGE,"commentary","slate");
assert.deepEqual(chooseCoverageColor(swapped,"commentary","default"),DEFAULT_COVERAGE);
const legacyColors={...DEFAULT_COVERAGE,commentaryColor:"teal",translationColor:"slate"};
assert.deepEqual(parseCoverage(legacyColors),legacyColors);

assert.deepEqual(chooseCoverageColor(DEFAULT_COVERAGE,"commentary","slate"),{...DEFAULT_COVERAGE,commentaryColor:"slate",translationColor:"blue"});
assert.deepEqual(chooseCoverageColor(DEFAULT_COVERAGE,"translation","teal"),{...DEFAULT_COVERAGE,translationColor:"teal"});
assert.equal(parseCoverage({...DEFAULT_COVERAGE,translationColor:"blue"}),null);
assert.equal(parseCoverage({...DEFAULT_COVERAGE,commentaryColor:"#123456"}),null);
assert.equal(parseCoverage({...DEFAULT_COVERAGE,showCommentary:"yes"}),null);
const {coverage,...legacy}=DEFAULT_READER_PREFS;
const custom={...coverage,showCommentary:false,translationColor:"violet" as const};
assert.deepEqual(parseReaderPrefsInput(legacy,custom)?.coverage,custom);
assert.deepEqual(parseReaderPrefsInput({...legacy,coverage:custom})?.coverage,custom);
assert.equal(parseReaderPrefsInput({...legacy,coverage:{...custom,translationColor:"blue"}}),null);
assert.deepEqual(readerPrefsFromStored(legacy)?.coverage,DEFAULT_COVERAGE);
assert.deepEqual(readerPrefsFromStored({...legacy,coverage:custom})?.coverage,custom);
console.log("Reader coverage preferences: legacy compatibility, named colors, independent toggles, swap and malformed input PASS");
// Subtle rails still communicate saved work visually in both themes.
const css=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
const themes=[css.split(".dark {")[0],css.split(".dark {")[1].split("}")[0],css.split(':root[data-theme="sepia"] {')[1].split("}")[0]];
const color=(theme:string,name:string)=>{const match=theme.match(new RegExp("--"+name+": (#[0-9a-f]{6});","i"));assert(match,name);return match[1];};
const luminance=(hex:string)=>{const rgb=hex.slice(1).match(/../g)!.map(part=>parseInt(part,16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;};
for(const theme of themes)for(const choice of COVERAGE_COLORS)for(const surface of ["bg-canvas","highlight-selection"]){
 const fg=luminance(color(theme,"coverage-"+choice)),bg=luminance(color(theme,surface));
 assert((Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05)>=3,choice+" on "+surface);
}
console.log("All muted coverage colors retain 3:1 contrast on normal and selected light/dark/sepia surfaces.");
