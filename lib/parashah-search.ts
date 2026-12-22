import { PARASHOT } from "@/data/parashot";
import { TANAKH_BOOKS } from "@/scripts/catalog";
import { normalizeBookAlias } from "./references";
import { chapterDestination } from "./reader-navigation";
import { projectVerseLabel, type VerseNumbering } from "./verse-numbering";
import { readerBookName, type ReaderNaming } from "./reader-names";
import type { SearchHit } from "./site-search";

// Alternative names enhance search only. Canonical start/end addresses remain in PARASHOT.
const names: Record<string, readonly string[]> = {
  bereshit:["בראשית","Bereishit","B’reishit","Bereshis"],noach:["נח","Noah","Noakh"],
  "lech-lecha":["לך לך","Lekh Lekha","Lech Lecha"],vayera:["וירא","VaYera"],
  "chayei-sarah":["חיי שרה","Chaye Sarah","Hayei Sarah","Chayei Sara"],toldot:["תולדות","Toldos","Toledot"],
  vayetze:["ויצא","Vayeitzei","Vayetzei"],vayishlach:["וישלח","Vayishlakh"],vayeshev:["וישב","Vayeishev"],
  miketz:["מקץ","Mikeitz","Miqetz"],vayigash:["ויגש"],vayechi:["ויחי","Vayechiy","Vayechi"],
  shemot:["שמות","Shemos"],vaera:["וארא","Va’era","Va’eira"],bo:["בא"],beshalach:["בשלח","Beshallach"],
  yitro:["יתרו","Yisro","Jethro"],mishpatim:["משפטים"],terumah:["תרומה","Trumah"],tetzaveh:["תצוה","Tetsaveh"],
  "ki-tisa":["כי תשא","Ki Tissa","Ki Sisa"],vayakhel:["ויקהל","Vayaqhel"],pekudei:["פקודי","Pekude","Pekudei"],
  vayikra:["ויקרא","Vayiqra"],tzav:["צו","Tsav"],shemini:["שמיני","Shmini"],tazria:["תזריע","Tazri’a"],
  metzora:["מצורע","Metsora","Metzora"],"acharei-mot":["אחרי מות","Achare Mot","Aharei Mot","Acharei Mos"],
  kedoshim:["קדושים","Qedoshim"],emor:["אמור"],behar:["בהר","B’har"],bechukotai:["בחוקתי","Bechukotay","Beḥuqotai","Behukotai"],
  bamidbar:["במדבר","Bemidbar","B’midbar"],nasso:["נשא","Naso"],behaalotecha:["בהעלתך","בהעלותך","Behaalotekha","Beha’alotecha"],
  shelach:["שלח","שלח לך","Shelach Lecha","Shlach"],korach:["קרח","Korah","Qorach"],chukat:["חקת","חוקת","Chukkat","Hukat","Huqqat"],
  balak:["בלק"],pinchas:["פינחס","פנחס","Pinhas","Phinehas"],matot:["מטות","Matos"],masei:["מסעי","Masey"],
  devarim:["דברים","Devorim"],vaetchanan:["ואתחנן","Va’etchanan","Vaetchanan"],eikev:["עקב","Ekev"],
  reeh:["ראה","Reeh"],shoftim:["שופטים","Shoftim"],"ki-teitzei":["כי תצא","Ki Tetze","Ki Teitze"],
  "ki-tavo":["כי תבוא","Ki Savo"],nitzavim:["נצבים","ניצבים","Nitsavim"],vayelech:["וילך","Vayelekh"],
  haazinu:["האזינו","Ha’azinu"],"vezot-haberakhah":["וזאת הברכה","Vezot Haberacha","V’Zot HaBerachah"],
};
const pairs = [
  ["vayakhel","pekudei"],["tazria","metzora"],["acharei-mot","kedoshim"],["behar","bechukotai"],
  ["chukat","balak"],["matot","masei"],["nitzavim","vayelech"],
] as const;
const normalize = normalizeBookAlias;
const single=PARASHOT.map(portion => {
  const [osis,chapter,verse]=portion.start.split(".");
  const book=TANAKH_BOOKS.find(row=>row.osis===osis);
  if(!book||!chapter||!verse)throw new Error("Invalid Torah portion start: "+portion.slug);
  return {slug:portion.slug,title:portion.title,book,chapter:Number(chapter),verse:Number(verse),
    aliases:[...new Set([portion.slug,portion.title,...(names[portion.slug]??[])].map(normalize))]};
});
const lookup=new Map(single.map(portion=>[portion.slug,portion]));
const combined=pairs.map(([a,b])=>{
  const first=lookup.get(a)!,second=lookup.get(b)!;
  return {...first,slug:a+"-"+b,title:first.title+"–"+second.title,aliases:first.aliases.flatMap(l=>second.aliases.map(r=>l+r))};
});
const rows=[...single,...combined];
const lookupPrefix=/^(?:parashat|parashah|parasha|parshas|parshat|parshah|parsha|פרשת|פרשה)(?:[\s\p{Pd}]+|[’'׳]+)/iu;
const ambiguous = new Set(["noah","jethro","phinehas","korah"].map(normalize));

export function findParashahMatches(raw:string) {
  const trimmed=raw.trim();
  const explicit=lookupPrefix.test(trimmed);
  const key=normalize(trimmed.replace(lookupPrefix,""));
  if(!key||/\p{N}/u.test(key))return {primary:[],secondary:[],ambiguousExact:false};
  const exact=rows.filter(row=>row.aliases.includes(key));
  const suggestions=key.length>=3||/\p{Script=Hebrew}/u.test(key)&&key.length>=2
    ? rows.filter(row=>!exact.includes(row)&&row.aliases.some(alias=>alias.startsWith(key))) : [];
  const primary=explicit||!ambiguous.has(key)?exact:[];
  return {primary,secondary:[...(primary.length===0?exact:[]),...suggestions],ambiguousExact:!explicit&&ambiguous.has(key)&&exact.length>0};
}
type Match = (typeof rows)[number];
export function parashahSearchHit(row:Match,project:string|undefined,numbering:VerseNumbering,naming:ReaderNaming="neutral"):SearchHit{
  const address=numbering==="english"?projectVerseLabel(numbering,row.book.osis,{chapter:row.chapter,verse:row.verse}):`${row.chapter}:${row.verse}`;
  return {kind:"verse",title:`Parshah · ${row.title}`,detail:`${readerBookName(naming,row.book.slug,row.book.title)} ${address}`,
    href:chapterDestination(project,row.book.slug,row.chapter,row.verse)};
}
