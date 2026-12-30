import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chooseCoverageColor,COVERAGE_COLORS,COVERAGE_GROUPS,DEFAULT_COVERAGE,parseCoverage,readCoverage,resolveCoverageColor,decodeReaderReceiptIds,decodeReaderUnreadRows,readerAttentionState} from "../lib/reader-coverage";
import {DEFAULT_READER_PREFS,parseReaderPrefsInput,readerPrefsFromStored} from "../lib/reader-prefs";
assert.deepEqual(readCoverage(null),DEFAULT_COVERAGE);
assert.deepEqual(parseCoverage(DEFAULT_COVERAGE),DEFAULT_COVERAGE);
assert.equal(resolveCoverageColor("commentary","default"),"blue");
assert.equal(resolveCoverageColor("translation","default"),"slate");
const swapped=chooseCoverageColor(DEFAULT_COVERAGE,"commentary","slate");
assert.deepEqual(chooseCoverageColor(swapped,"commentary","default"),DEFAULT_COVERAGE);
const legacyColors={...DEFAULT_COVERAGE,commentaryColor:"teal",translationColor:"slate"};
assert.deepEqual(parseCoverage(legacyColors),legacyColors);
assert.equal(COVERAGE_COLORS.length,13);
assert.deepEqual(COVERAGE_GROUPS.map(group=>[group.id,group.colors.length]),[["bright",5],["pastel",5],["gray",3]]);
assert.equal(new Set(COVERAGE_COLORS).size,13);
for(const color of COVERAGE_COLORS.filter(color=>color!=="blue"&&color!=="slate")){
 const prefs=chooseCoverageColor(DEFAULT_COVERAGE,"commentary",color);
 assert.equal(prefs.commentaryColor,color);
 assert.deepEqual(parseCoverage(prefs),prefs);
 const swapped=chooseCoverageColor(prefs,"translation",color);
 assert.equal(resolveCoverageColor("commentary",swapped.commentaryColor),"slate");
 assert.equal(resolveCoverageColor("translation",swapped.translationColor),color);
 assert.deepEqual(parseCoverage(swapped),swapped);
}

// Every valid legacy pair (including default and explicit aliases) migrates
// without losing a lane or converting to an unknown color.
const oldChoices=["default","blue","slate","crimson","orange","emerald","cyan","cobalt","purple","magenta","lime","teal","violet","gold"] as const;
const retired=["cyan","lime","purple"];
for(const commentaryColor of oldChoices)for(const translationColor of oldChoices){
 const input={...DEFAULT_COVERAGE,commentaryColor,translationColor,showCommentary:false};
 const equalOld=(commentaryColor==="default"?"blue":commentaryColor)===(translationColor==="default"?"slate":translationColor);
 const parsed=parseCoverage(input);
 if(equalOld){assert.equal(parsed,null);continue;}
 assert(parsed,JSON.stringify(input));
 assert.equal(parsed.showCommentary,false);
 assert.equal(parsed.showTranslation,true);
 assert.deepEqual(readCoverage(input),parsed);
 assert.deepEqual(parseCoverage(parsed),parsed);
 assert.notEqual(resolveCoverageColor("commentary",parsed.commentaryColor),resolveCoverageColor("translation",parsed.translationColor));
 if(!retired.includes(commentaryColor))assert.equal(parsed.commentaryColor,commentaryColor);
 if(!retired.includes(translationColor))assert.equal(parsed.translationColor,translationColor);
}
assert.deepEqual(parseCoverage({...DEFAULT_COVERAGE,commentaryColor:"teal",translationColor:"cyan"}),{...DEFAULT_COVERAGE,commentaryColor:"teal",translationColor:"blue"});
assert.deepEqual(parseCoverage({...DEFAULT_COVERAGE,commentaryColor:"purple",translationColor:"violet"}),{...DEFAULT_COVERAGE,commentaryColor:"magenta",translationColor:"violet"});
for(const commentaryColor of COVERAGE_COLORS)for(const translationColor of COVERAGE_COLORS){
 const input={...DEFAULT_COVERAGE,commentaryColor,translationColor};
 assert.deepEqual(parseCoverage(input),commentaryColor===translationColor?null:input);
}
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
for(const theme of themes)for(const choice of COVERAGE_COLORS)for(const surface of ["bg-canvas","highlight-selection","md-sys-color-dialog-surface"]){
 const fg=luminance(color(theme,"coverage-"+choice)),bg=luminance(color(theme,surface));
 assert.match(color(theme,"coverage-swatch-"+choice),/^#[0-9a-f]{6}$/i);
 assert((Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05)>=3,choice+" on "+surface);
}
console.log("All 13 coverage colors retain 3:1 contrast on normal and selected light/dark/sepia surfaces.");

// #227 shape, priority and exact per-entry confirmation (never whole-verse).
assert.equal(decodeReaderReceiptIds([1,1]),null);
assert.equal(decodeReaderReceiptIds([1,-1]),null);
assert.equal(decodeReaderReceiptIds([1,"2"]),null);
assert.equal(decodeReaderReceiptIds([1,2],1),null);
assert.equal(decodeReaderUnreadRows([{wrong:3}]),null);
assert.deepEqual(decodeReaderUnreadRows([{commentary_id:3},{commentary_id:7}]),[3,7]);
assert.deepEqual(readerAttentionState(undefined,new Set()),{unread:false,unresolved:false,marker:null,label:""});
const both={unreadIds:[3,7],unresolved:true};
assert.deepEqual(readerAttentionState(both,new Set([3])),{unread:true,unresolved:true,marker:"review",label:"New collaborator commentary; Unresolved replies"});
assert.equal(readerAttentionState(both,new Set([3,7])).label,"Unresolved replies");
assert.equal(readerAttentionState({...both,unresolved:false},new Set([3])).marker,"new");
assert.equal(readerAttentionState({...both,unresolved:false},new Set([3,7])).marker,null);
for(const theme of themes)for(const role of ["md-sys-color-primary","status-warning"])for(const surface of ["bg-canvas","highlight-selection"]){
 const fg=luminance(color(theme,role)),bg=luminance(color(theme,surface));
 assert((Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05)>=3,role+" on "+surface);
}
for(const theme of themes){
 const glyph=luminance(color(theme,"status-on-warning")),badge=luminance(color(theme,"status-warning"));
 assert((Math.max(glyph,badge)+0.05)/(Math.min(glyph,badge)+0.05)>=4.5,"Review ! contrast against filled amber badge");
}
console.log("Reader attention: scoped confirmed IDs, priority, dual-status label, three-theme badge/surface and 4.5:1 glyph contrast PASS");
