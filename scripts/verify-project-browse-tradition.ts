import assert from "node:assert/strict";
import { parseBrowseTradition } from "../lib/project-browse-tradition";
import { openingTradition } from "../lib/timeline-religion";
const all=["Jewish","Christian","Islamic","Latter-day Saint"];
// The project first, then the reader's own choice, then nothing (Browse then lists every religion).
assert.equal(openingTradition({project:"christianity",religion:"Judaism"},all),"Christian");
assert.equal(openingTradition({project:"judaism",religion:"Christianity"},all),"Jewish");
assert.equal(openingTradition({project:null,religion:"Judaism"},all),"Jewish");
assert.equal(openingTradition({project:undefined,religion:"Christianity"},all),"Christian");
assert.equal(openingTradition({religion:"Islam"},all),"Islamic");
assert.equal(openingTradition({religion:"Christianity",denomination:"Latter-day Saint"},all),"Latter-day Saint");
assert.equal(openingTradition({religion:null,legacy:"Muslim"},all),"Islamic");
for(const religion of ["Buddhism","No religion","",null,"__proto__"])assert.equal(openingTradition({religion},all),"");
// A resolved choice can be passed back in.
for(const religion of all)assert.equal(openingTradition({religion},all),religion);
assert.equal(parseBrowseTradition("Judaism"),null);
assert.equal(parseBrowseTradition("__proto__"),null);
console.log("Browse and timeline opening religion: precedence, every choice, unknown values and strict project setting PASS");
