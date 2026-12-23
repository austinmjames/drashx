import assert from "node:assert/strict";
import {decodeNamedTranslations,normalizeNamedTranslation,positiveNamedId,originalNamedTranslationLabel} from "../lib/named-project-translations";
const tanakh={workId:1,workSlug:"tanakh",workTitle:"Tanakh",editionId:17,name:"תורה ὁ",revision:2,baseEdition:"standard",originalSlug:"jps-1917",legacy:false,consistent:true};
const nt={workId:2,workSlug:"nt",workTitle:"New Testament",editionId:null,name:null,revision:0,baseEdition:"standard",originalSlug:"web",legacy:true,consistent:true};
const valid=decodeNamedTranslations({editable:true,items:[tanakh,nt]});
assert.equal(valid.state,"ready");
if(valid.state==="ready"){assert.equal(originalNamedTranslationLabel(valid.items[0]),"JPS 1917");assert.equal(originalNamedTranslationLabel(valid.items[1]),"World English Bible");}
assert.equal(decodeNamedTranslations(null).state,"off");
for(const item of [{...tanakh,originalSlug:"web"},{...nt,editionId:42},{...tanakh,revision:0},{...tanakh,editionId:"x"},{...nt,workId:1},{...nt,workSlug:"quran"}])
  assert.equal(decodeNamedTranslations({editable:true,items:[tanakh,item]}).state,"unavailable");
assert.equal(normalizeNamedTranslation("  תּוֹרָה λόγος  "),"תּוֹרָה λόγος");
for(const value of ["","  ","\u00a0","a\u202e","a\nb","x".repeat(121),null])assert.equal(normalizeNamedTranslation(value),null);
assert.equal(positiveNamedId("42"),42);
for(const value of ["04","1e2","-1",0,NaN,9007199254740992])assert.equal(positiveNamedId(value),null);
console.log("Named translation decoding, immutable work/base scope, Unicode and fail-closed identity validation PASS");
