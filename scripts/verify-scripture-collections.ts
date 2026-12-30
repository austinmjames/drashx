import { DXT_EXACT_REVIEWED_BOOKS } from "../data/dxt-exact-reviewed-books";
import { translationEditingBlockedMessage } from "../lib/project-translation-display";
import assert from "node:assert/strict";
import {
  EXPANSION_COLLECTIONS,
  EXPANSION_BOOKS,
  canonicalChapterForBook,
  collectionForBookSlug,
  scriptureCollection,
} from "../data/scripture-collections";
import { parseCatalogWorkRights, editableCatalogRights, editableCatalogBookTranslation, projectTranslationEditingStatus } from "../lib/catalog-rights";
import { pickerDivisions, publicBooks, findCatalogBook } from "../lib/scripture";
import { parseReference } from "../lib/references";
import {
  canSearchScripture,
  normalizeScriptureQuery,
  parseScriptureSearchFilter,
  scriptureSearchLanguage,
} from "../lib/scripture-search";
import { scriptureDirection, scriptureHtmlLang, scriptureScriptClass, wordStudyLang } from "../lib/scripture-display";
import { matchesRelatedCollection } from "../lib/related-passage-collection";
import { categoryBySlug } from "../lib/library";
import type { BookFile, VerseRecord } from "./text-types";

assert.deepEqual(EXPANSION_COLLECTIONS.map((collection) => collection.id), [
  "book-of-mormon",
  "doctrine-and-covenants",
  "pearl-of-great-price",
  "quran",
  ...DXT_EXACT_REVIEWED_BOOKS.map(book=>book.id),
]);
assert.equal(scriptureCollection("quran")?.books.length, 114);
assert.equal(scriptureCollection("book-of-mormon")?.books.length, 15);
assert.equal(scriptureCollection("pearl-of-great-price")?.books.length, 5);
assert.equal(scriptureCollection("doctrine-and-covenants")?.structure, "section-verse");
assert.equal(scriptureCollection("quran")?.structure, "surah-ayah");
assert.equal(scriptureCollection("quran")?.direction, "rtl");
assert.equal(scriptureCollection("quran")?.languageCode, "ar");
const quran = scriptureCollection("quran")!;
assert.equal(quran.original.license, "cc-by-sa-4.0");
assert.equal(quran.translation.license, "cc-by-nd-4.0");
assert.equal(editableCatalogRights(quran.original),false);
assert.equal(editableCatalogRights(quran.translation),false);
assert.equal(editableCatalogRights({...quran.translation,editable:true}),false);
const quranRights={slug:"quran",original:quran.original,translation:quran.translation};
assert.equal(editableCatalogBookTranslation({work:"quran"},quranRights),false);
assert.equal(editableCatalogBookTranslation({work:"quran",translationEditable:true},{...quranRights,translation:{...quran.translation,editable:true}}),false);
const bom=scriptureCollection("book-of-mormon")!;
const bomRights={slug:bom.id,original:bom.original,translation:bom.translation};
assert.equal(editableCatalogBookTranslation({work:bom.id},bomRights),true);
assert.equal(editableCatalogBookTranslation({work:bom.id,translationEditable:false},bomRights),false);
assert.equal(editableCatalogBookTranslation({work:bom.id,translationLicense:"cc-by-nd-4.0"},bomRights),false);
assert.equal(editableCatalogBookTranslation({work:"tanakh"},undefined),true);
assert.equal(editableCatalogBookTranslation({work:"nt"},undefined),true);
assert.equal(editableCatalogBookTranslation({work:"nt",translationLicense:"cc-by-nd-4.0"},undefined),false);
assert.equal(editableCatalogBookTranslation({work:"future-work"},undefined),false);
assert.equal(editableCatalogBookTranslation({work:"future-work"},{...bomRights,slug:"future-work"}),true);
assert.equal(editableCatalogBookTranslation({work:"future-work"},{slug:"future-work"}),false);
assert.equal(projectTranslationEditingStatus({work:"quran"},quranRights),"read-only");
assert.equal(projectTranslationEditingStatus({work:bom.id},bomRights),"unavailable");
assert.equal(translationEditingBlockedMessage(projectTranslationEditingStatus({work:bom.id},bomRights),true),
  "Translation editing is not yet available for this text. You can still add commentary.");
assert.equal(translationEditingBlockedMessage("unavailable",false),"Translation editing is not yet available for this text.");
assert.equal(translationEditingBlockedMessage("read-only",true),"The reference translation is read-only. You can still add commentary.");
assert.equal(translationEditingBlockedMessage("editable",true),"Translation editing is temporarily unavailable. Reload to check the edition.");
assert.equal(translationEditingBlockedMessage(undefined,false),"Translation editing is temporarily unavailable. Reload to check the edition.");
assert.equal(projectTranslationEditingStatus({work:"tanakh"},undefined),"editable");
assert.equal(projectTranslationEditingStatus({work:"nt"},undefined),"editable");
assert.equal(projectTranslationEditingStatus({work:"future-work"},{...bomRights,slug:"future-work"}),"unavailable");
assert.equal(projectTranslationEditingStatus({work:"nt",translationLicense:"cc-by-nd-4.0"},undefined),"read-only");
assert.equal(publicBooks().filter(book=>book.work==="quran").reduce((n,book)=>n+book.verses,0),6236);
assert.equal(publicBooks().filter(book=>book.work==="quran").every(book=>book.editable===false && book.translationEditable===false),true);
assert.equal(EXPANSION_BOOKS.length, 15 + 1 + 5 + 114 + DXT_EXACT_REVIEWED_BOOKS.reduce((n,w)=>n+w.books.length,0)-1);
assert.equal(new Set(EXPANSION_BOOKS.map(b=>b.slug)).size,EXPANSION_BOOKS.length);
assert.equal(collectionForBookSlug("articles-of-faith")?.originalLabel,"Historical English (1913)");
assert.equal(matchesRelatedCollection("AofF","pearl-of-great-price"),true);
assert.equal(matchesRelatedCollection("AofF","latter-day-saint"),true);
assert.equal(matchesRelatedCollection("AofF","bible"),false);

assert.equal(categoryBySlug("pearl-of-great-price")?.name, "Pearl of Great Price");
assert.equal(categoryBySlug("quran")?.books.length, 114);

const picker = pickerDivisions();
assert.equal(picker.some((group) => group.id === "book-of-mormon" && group.books.length === 15), true);
assert.equal(picker.some(group => group.id === "doctrine-and-covenants"),false);
assert.deepEqual(picker.find(group=>group.id==="pearl-of-great-price")?.books.map(b=>b.slug),["articles-of-faith"]);
assert.equal(picker.flatMap(g=>g.books).filter(b=>b.slug==="articles-of-faith").length,1);
assert.equal(publicBooks().filter(b=>b.work==="articles-of-faith").length,1);
assert.equal(projectTranslationEditingStatus({work:"articles-of-faith"},{slug:"articles-of-faith",original:scriptureCollection("articles-of-faith")!.original,translation:scriptureCollection("articles-of-faith")!.translation}),"unavailable");
assert.equal(publicBooks().filter((book) => book.work === "book-of-mormon").length, 15);
assert.equal(publicBooks().some((book) => book.work === "doctrine-and-covenants" || book.work === "pearl-of-great-price"), false);
assert.equal(findCatalogBook("1-nephi")?.work, "book-of-mormon");
assert.equal(findCatalogBook("al-baqarah")?.work,"quran");
assert.equal(findCatalogBook("doctrine-and-covenants"), null);

assert.equal(scriptureSearchLanguage("بسم الله"), "ar");
assert.equal(scriptureSearchLanguage("בראשית"), "hbo");
assert.equal(scriptureSearchLanguage("λογος"), "grc");
assert.equal(normalizeScriptureQuery("بِسْمِ"), normalizeScriptureQuery("بسم"));
assert.equal(normalizeScriptureQuery("الرحمن"), normalizeScriptureQuery("الرحمٰن"));
assert.equal(normalizeScriptureQuery("ة"), "ه");
assert.equal(canSearchScripture("الله"), true);
assert.equal(parseScriptureSearchFilter({ corpus: "quran", book: "", page: 1 })?.corpus, "quran");
assert.equal(parseScriptureSearchFilter({ corpus: "bible", book: "", page: 1 }), null);

assert.equal(scriptureHtmlLang("hbo"), "he");
assert.equal(scriptureHtmlLang("ar"), "ar");
assert.equal(scriptureDirection("ar"), "rtl");
assert.equal(scriptureScriptClass("ar"), "scripture-ar text-right");
assert.equal(wordStudyLang("ar"), null);
assert.equal(wordStudyLang("hbo"), "he");

const baqarah = parseReference("Al-Baqarah 2:255");
assert.equal(baqarah?.slug, "al-baqarah");
assert.equal(baqarah?.chapter, 2);
assert.equal(baqarah?.verseStart, 255);
assert.equal(canonicalChapterForBook("al-baqarah", 1), 2);
assert.equal(parseReference("Doctrine and Covenants 76:22")?.chapter, 76);
assert.equal(parseReference("1 Nephi 1:1")?.slug, "1-nephi");

const rights = parseCatalogWorkRights({
  slug: "quran",
  original: {
    license: "cc-by-3.0",
    attribution: "Tanzil Uthmani Arabic, verbatim only",
    sourceUrl: "https://tanzil.net/docs/Text_License",
    editable: false,
  },
  translation: {
    license: "public-domain",
    attribution: "Pickthall 1930",
    sourceUrl: "https://www.drashx.com",
    editable: true,
  },
});
assert.equal(rights?.original.license, "cc-by-3.0");
assert.equal(editableCatalogRights(rights!.original), false);
for (const work of ["quran", "doctrine-and-covenants", "pearl-of-great-price"]) {
  const pending = scriptureCollection(work)!;
  assert.equal(editableCatalogRights(pending.original), false);
  assert.equal(editableCatalogRights(pending.translation), false);
}
assert.equal(parseCatalogWorkRights({ slug: "quran", original: { license: "cc-by-nd-4.0" } }), null);

function verseCards(file: BookFile, chapter: number): VerseRecord[] {
  return file.verses.filter((verse) => verse.chapter === chapter);
}

const dc: BookFile = {
  osis: "DC",
  slug: "doctrine-and-covenants",
  title: "Doctrine and Covenants",
  abbreviation: "DC",
  sortOrder: 1,
  verses: [
    { osisId: "DC.76.22", chapter: 76, number: 22, original: "Section verse", omittedInBase: false, translation: "Section verse" },
    { osisId: "DC.76.23", chapter: 76, number: 23, original: "Next verse", omittedInBase: false, translation: "Next verse" },
  ],
};
assert.equal(verseCards(dc, 76).length, 2);
assert.equal(verseCards(dc, 76)[0]?.number, 22);

const surah: BookFile = {
  osis: "S002",
  slug: "al-baqarah",
  title: "Al-Baqarah",
  abbreviation: "S002",
  sortOrder: 2,
  verses: [
    { osisId: "S002.2.255", chapter: 2, number: 255, original: "اللَّهُ", omittedInBase: false, translation: "Allah" },
  ],
};
assert.equal(verseCards(surah, 2)[0]?.number, 255);
assert.equal(verseCards(surah, 2)[0]?.original.length > 0, true);

console.log("Verified multi-tradition collections, Arabic search, Book of Mormon picker activation, verse-card units, and catalog rights.");
