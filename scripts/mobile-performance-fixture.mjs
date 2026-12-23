// Local public-text-only mock for lab measurements. No auth or mutation.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {join} from "node:path";

const folder=join(process.cwd(),"data","texts");
const books=JSON.parse(readFileSync(join(folder,"catalog.json"),"utf8")).books;
const catalog=books.map((book,i)=>({...book,id:i+1,work_id:book.work==="tanakh"?1:2}));
const port=Number(process.env.DRASHX_FIXTURE_API_PORT??4567);
if(!Number.isSafeInteger(port)||port<1024||port>65535)throw new Error("Invalid local fixture port");
const filter=(rows,params,key)=>params.get(key)?.startsWith("eq.")?rows.filter(x=>String(x[key])===params.get(key).slice(3)):rows;
const chapterId=(book,number)=>book.id*1000+number;
const server=createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1");
  const params=url.searchParams;
  const send=(data,status=200)=>{
    if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(data));
  };
  if(req.method!=="GET"&&req.method!=="HEAD")return send({message:"Read-only public fixture"},405);
  if(url.pathname.startsWith("/auth/"))return send({message:"Not signed in"},401);
  switch(url.pathname.split("/").at(-1)){
    case "books":return send(filter(filter(catalog,params,"slug"),params,"id").map(b=>({
      id:b.id,work_id:b.work_id,slug:b.slug,title:b.title,osis_code:b.osis,sort_order:b.sortOrder,
      works:{title:b.work==="tanakh"?"Hebrew Bible":"New Testament",language_code:b.languageCode,sort_order:b.work_id},
      chapters:b.chapters.map(number=>({number}))
    })));
    case "chapters":return send(catalog.flatMap(b=>b.chapters.map(number=>({id:chapterId(b,number),book_id:b.id,number}))).filter(x=>
      (!params.has("book_id")||params.get("book_id")==="eq."+x.book_id)&&(!params.get("number")?.startsWith("eq.")||params.get("number")==="eq."+x.number)));
    case "work_base_translations":{
      const work=Number(params.get("work_id")?.slice(3));return send(work?[{translation_id:work,translations:{title:catalog.find(b=>b.work_id===work)?.translationTitle,slug:work===1?"jps-1917":"web",license:"public-domain",language_code:"en"}}]:[]);
    }
    case "verses":{
      const id=Number(params.get("chapter_id")?.slice(3));if(!id)return send([{id:1}]);
      const book=catalog.find(b=>b.id===Math.floor(id/1000));if(!book)return send([]);
      const verseRows=JSON.parse(readFileSync(join(folder,book.work,book.slug+".json"),"utf8")).verses;
      return send(verseRows.filter(v=>v.chapter===id%1000).map(v=>({id:id*1000+v.number,number:v.number,osis_id:v.osisId,
        original_text:v.original,omitted_in_base:v.omittedInBase,verse_translations:[{body:v.translation,translation_id:book.work_id}]})));
    }
    case "translations":{
      const requested=Number(params.get("verse_translations.verses.chapters.book_id")?.slice(3));
      const book=catalog.find(b=>b.id===requested);
      const editions=[{id:1,slug:"jps-1917",title:catalog.find(b=>b.work_id===1)?.translationTitle},{id:2,slug:"web",title:catalog.find(b=>b.work_id===2)?.translationTitle}];
      return send(book?editions.filter(x=>x.id===book.work_id):filter(editions,params,"slug"));
    }
    default:return send([]);
  }
});
server.listen(port,"127.0.0.1",()=>console.log("Read-only scripture fixture on loopback:"+port));
