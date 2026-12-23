/* Pure public-origin data contract shared by shell and regression tests. */
(() => {
  "use strict";
  const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const maxBookBytes=8_000_000;
  const validText=(value,max=300_000)=>typeof value==="string"&&value.length<=max;
  const positive=value=>Number.isSafeInteger(value)&&value>0;
  const safeUrl=value=>{try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password;}catch{return false;}};
  function bookInfo(book){
    if(!book||typeof book.slug!=="string"||!slugPattern.test(book.slug)||book.slug.length>80||
      !validText(book.title,120)||!validText(book.osis,20)||!validText(book.translationTitle,180)||
      !Array.isArray(book.chapters)||!book.chapters.length||book.chapters.length>200||!book.chapters.every(positive)||
      new Set(book.chapters).size!==book.chapters.length||!positive(book.verses)||book.verses>4000)return null;
    if(!((book.work==="tanakh"&&book.languageCode==="hbo"&&book.direction==="rtl")||
         (book.work==="nt"&&book.languageCode==="grc"&&book.direction==="ltr")))return null;
    if(!book.chapters.every((number,index)=>index===0||number>book.chapters[index-1]))return null;
    return {slug:book.slug,title:book.title,osis:book.osis,work:book.work,chapters:[...book.chapters],verses:book.verses,
      languageCode:book.languageCode,direction:book.direction,translationTitle:book.translationTitle};
  }
  function catalog(raw){
    if(raw?.schemaVersion!==1||!Array.isArray(raw.books)||raw.books.length>66)return null;
    const books=[],seen=new Set();
    for(const item of raw.books){
      const book=bookInfo(item);
      if(!book||seen.has(book.slug)||!positive(item.estimatedBytes)||item.estimatedBytes>maxBookBytes)return null;
      seen.add(book.slug);books.push({...book,estimatedBytes:item.estimatedBytes});
    }
    return books;
  }
  function decodeBook(raw,expected){
    if(raw?.schemaVersion!==1||typeof raw.revision!=="string"||!/^([a-f0-9]{64})$/.test(raw.revision))return null;
    const book=bookInfo(raw.book);
    if(!book||expected!==book.slug||!Array.isArray(raw.verses)||raw.verses.length!==book.verses||
      !Array.isArray(raw.attributions)||raw.attributions.length!==2)return null;
    const credits=[];
    for(const [index,item] of raw.attributions.entries()){
      if(!item||!validText(item.title,180)||!validText(item.credit,1200)||!safeUrl(item.sourceUrl)||
        item.license!==(index===0?"cc-by-4.0":"public-domain"))return null;
      credits.push({title:item.title,credit:item.credit,sourceUrl:item.sourceUrl,license:item.license});
    }
    let lastChapter=0,lastVerse=0;
    const verses=[];
    for(const verse of raw.verses){
      if(!verse||!book.chapters.includes(verse.chapter)||!positive(verse.number)||
        verse.osisId!==book.osis+"."+verse.chapter+"."+verse.number||!validText(verse.original,4000)||!validText(verse.translation,4000)||
        typeof verse.omittedInBase!=="boolean"||verse.chapter<lastChapter||
        (verse.chapter===lastChapter&&verse.number<=lastVerse))return null;
      lastChapter=verse.chapter;lastVerse=verse.number;
      verses.push({osisId:verse.osisId,chapter:verse.chapter,number:verse.number,original:verse.original,translation:verse.translation,omittedInBase:verse.omittedInBase});
    }
    if(book.chapters.some(number=>!verses.some(verse=>verse.chapter===number)))return null;
    return {schemaVersion:1,book,revision:raw.revision,attributions:credits,verses};
  }
  const normalized=value=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/\s+/g," ").trim();
  function search(books,query,maxResults=50){
    const needle=normalized(query);
    if(needle.length<2)return {matches:[],total:0};
    const matches=[];let total=0;
    for(const data of books)for(const verse of data.verses){
      const original=normalized(verse.original).includes(needle);
      const translation=normalized(verse.translation).includes(needle);
      if(!original&&!translation)continue;
      total++;
      if(matches.length<maxResults)matches.push({slug:data.book.slug,title:data.book.title,chapter:verse.chapter,number:verse.number,text:original?verse.original:verse.translation,lang:original?(data.book.direction==="rtl"?"he":"grc"):"en",dir:original?data.book.direction:"ltr"});
    }
    return {matches,total};
  }
  globalThis.DrashxOfflineData=Object.freeze({maxBookBytes,catalog,decodeBook,search});
})();
