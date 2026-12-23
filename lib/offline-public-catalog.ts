import {createHash} from "node:crypto";
import {readFileSync,statSync} from "node:fs";
import {join} from "node:path";
import type {BookFile,CatalogBook,Manifest,TextCatalog} from "@/scripts/text-types";

const directory=join(process.cwd(),"data","texts");
const loadCatalog=():TextCatalog=>JSON.parse(readFileSync(join(directory,"catalog.json"),"utf8"));
const loadManifest=():Manifest=>JSON.parse(readFileSync(join(directory,"manifest.json"),"utf8"));
const safeSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function eligible(book:CatalogBook,manifest:Manifest){
  const work=manifest.works.find(work=>work.slug===book.work);
  if(!safeSlug.test(book.slug)||!work||work.license!=="cc-by-4.0"||work.baseTranslation.license!=="public-domain"||
    !work.books.some(item=>item.file===`${book.work}/${book.slug}.json`))return null;
  return work;
}
function bookPath(book:CatalogBook){return join(directory,book.work,book.slug+".json");}
function publicBook(book:CatalogBook){
  return {slug:book.slug,title:book.title,osis:book.osis,work:book.work,chapters:book.chapters,verses:book.verses,
    languageCode:book.languageCode,direction:book.direction,translationTitle:book.translationTitle};
}

/** Never reads hosted tables, arbitrary filenames, user sessions or project data. */
export function offlinePublicCatalog(){
  const catalog=loadCatalog(),manifest=loadManifest();
  return {schemaVersion:1,books:catalog.books.flatMap(book=>eligible(book,manifest)?[
    {...publicBook(book),estimatedBytes:statSync(bookPath(book)).size}
  ]:[])};
}

export function offlinePublicBook(slug:string){
  if(!safeSlug.test(slug))return null;
  const book=loadCatalog().books.find(candidate=>candidate.slug===slug);
  if(!book)return null;
  const work=eligible(book,loadManifest());if(!work)return null;
  const json=readFileSync(bookPath(book),"utf8"),file=JSON.parse(json) as BookFile;
  if(file.slug!==book.slug||file.osis!==book.osis||file.verses.length!==book.verses)return null;
  return {
    schemaVersion:1,book:publicBook(book),revision:createHash("sha256").update(json).digest("hex"),
    attributions:[
      {title:work.title,license:work.license,sourceUrl:work.sourceUrl,credit:work.attribution},
      {title:work.baseTranslation.title,license:work.baseTranslation.license,sourceUrl:work.baseTranslation.sourceUrl,credit:work.baseTranslation.attribution},
    ],
    verses:file.verses.map(verse=>({osisId:verse.osisId,chapter:verse.chapter,number:verse.number,original:verse.original,translation:verse.translation,omittedInBase:verse.omittedInBase})),
  };
}
