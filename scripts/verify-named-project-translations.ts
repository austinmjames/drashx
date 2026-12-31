import assert from "node:assert/strict";
import {decodeNamedTranslations,normalizeNamedTranslation,positiveNamedId,originalNamedTranslationLabel,parseNamedTranslationMetadata,fullNamedTranslationLabel,compactNamedTranslationLabel,namedTranslationCitationLabel,namedTranslationPublicationCredit,editableWorkSlugs} from "../lib/named-project-translations";
const tanakh={workId:1,workSlug:"tanakh",workTitle:"Tanakh",editionId:17,name:"תורה ὁ",revision:2,baseEdition:"standard",originalSlug:"jps-1917",legacy:false,consistent:true};
const nt={workId:2,workSlug:"nt",workTitle:"New Testament",editionId:null,name:null,revision:0,baseEdition:"standard",originalSlug:"web",legacy:true,consistent:true};
const valid=decodeNamedTranslations({editable:true,items:[tanakh,nt]});
assert.equal(valid.state,"ready");
if(valid.state==="ready"){assert.equal(originalNamedTranslationLabel(valid.items[0]),"JPS 1917");assert.equal(originalNamedTranslationLabel(valid.items[1]),"World English Bible");}
// Another collection keeps its own base, whatever the project chose for the Bible (#502).
const mormon={...tanakh,workId:3,workSlug:"book-of-mormon",workTitle:"Book of Mormon",editionId:18,originalSlug:"bom-1920"};
for(const baseEdition of ["standard","asv-1901"]){
  const three=decodeNamedTranslations({editable:true,items:[{...tanakh,baseEdition,originalSlug:baseEdition==="standard"?"jps-1917":"asv-1901"},{...nt,baseEdition,originalSlug:baseEdition==="standard"?"web":"asv-1901"},{...mormon,baseEdition}]});
  assert.equal(three.state,"ready");if(three.state==="ready")assert.equal(originalNamedTranslationLabel(three.items[2]),"1920 edition");
}
for(const item of [{...mormon,originalSlug:"web"},{...mormon,baseEdition:"asv-1901",originalSlug:"asv-1901"},{...mormon,workSlug:"quran",originalSlug:"clearquran-allah-2026"},{...mormon,workSlug:"unknown-text"}])
  assert.equal(decodeNamedTranslations({editable:true,items:[item]}).state,"unavailable");
assert.equal(decodeNamedTranslations(null).state,"off");
for(const item of [{...tanakh,originalSlug:"web"},{...nt,editionId:42},{...tanakh,revision:0},{...tanakh,editionId:"x"},{...nt,workId:1},{...nt,workSlug:"quran"}])
  assert.equal(decodeNamedTranslations({editable:true,items:[tanakh,item]}).state,"unavailable");
assert.equal(normalizeNamedTranslation("  תּוֹרָה λόγος  "),"תּוֹרָה λόγος");
for(const value of ["","  ","\u00a0","a\u202e","a\nb","x".repeat(121),null])assert.equal(normalizeNamedTranslation(value),null);
assert.equal(positiveNamedId("42"),42);
for(const value of ["04","1e2","-1",0,NaN,9007199254740992])assert.equal(positiveNamedId(value),null);
console.log("Named translation decoding, immutable work/base scope, Unicode and fail-closed identity validation PASS");

const meta=parseNamedTranslationMetadata("  מ״נΤ  ","2026");assert.deepEqual(meta,{abbreviation:"מ״נΤ",editionYear:2026});
assert.deepEqual(parseNamedTranslationMetadata("", ""),{abbreviation:null,editionYear:null});
for(const [short,year] of [["x".repeat(25),2026],["a\n",2026],["a\u202e",2026],["\u200b",2026],["💠",2026],["MNT","0"],["MNT","2026.1"],["MNT","2e3"],["MNT",10000],["MNT",true]])assert.equal(parseNamedTranslationMetadata(short,year),null);
const labelled={name:"My New Translation",workTitle:"New Testament",abbreviation:"MNT",editionYear:2026};
assert.equal(fullNamedTranslationLabel(labelled),"My New Translation (MNT 2026)");assert.equal(compactNamedTranslationLabel(labelled),"MNT 2026");assert.equal(fullNamedTranslationLabel({...labelled,abbreviation:null}),"My New Translation 2026");
assert.equal(namedTranslationCitationLabel(labelled),"MNT 2026 · New Testament");assert.equal(namedTranslationPublicationCredit(labelled),"Project translation (New Testament): My New Translation (MNT 2026).");
assert.notEqual(namedTranslationCitationLabel(labelled),namedTranslationCitationLabel({...labelled,workTitle:"Tanakh"}));
const metadataResult=decodeNamedTranslations({editable:true,metadataAvailable:true,items:[{...tanakh,abbreviation:"מ״נΤ",editionYear:2026},{...nt,abbreviation:null,editionYear:null}]});assert.equal(metadataResult.state,"ready");
if(metadataResult.state==="ready"){assert.equal(metadataResult.items[0].editionYear,2026);assert.equal(metadataResult.items[1].abbreviation,null);}
for(const value of [{...nt,abbreviation:"BAD",editionYear:null},{...tanakh,abbreviation:"",editionYear:2026},{...tanakh,abbreviation:"MNT",editionYear:"2026"}])assert.equal(decodeNamedTranslations({editable:true,metadataAvailable:true,items:[value]}).state,"unavailable");
console.log("Optional explicit edition abbreviation/year, Unicode, validation, legacy and disambiguation PASS");

// Find & Replace asks the server which texts are open, and refuses an answer it cannot trust (#502).
assert.deepEqual(editableWorkSlugs([{work:"nt",translation:"web"},{work:"tanakh",translation:"jps-1917"}]),["nt","tanakh"]);
assert.deepEqual(editableWorkSlugs([{work:"book-of-mormon",translation:"bom-1920"}]),["book-of-mormon"]);
assert.deepEqual(editableWorkSlugs([]),[]);
for(const bad of [null,undefined,"nt",{work:"nt"},[null],[{work:"quran"}],[{work:"unknown"}],[{}],[{work:"nt"},{work:"nt"}],Array.from({length:60},()=>({work:"nt"}))])assert.equal(editableWorkSlugs(bad),null);
console.log("Texts open for translation PASS");
