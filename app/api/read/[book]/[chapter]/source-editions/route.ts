import {findCatalogBook} from "@/lib/scripture";
import {publishedEditionChoices,scriptureEditionsEnabled} from "@/lib/scripture-edition-server";

export async function GET(_request:Request,{params}:{params:Promise<{book:string;chapter:string}>}){
  if(!scriptureEditionsEnabled())return Response.json({error:"Not found"},{status:404});
  const {book:slug,chapter:raw}=await params;const book=findCatalogBook(slug);
  if(!book||!/^\d+$/.test(raw)||!book.chapters.includes(Number(raw)))return Response.json({error:"Not found"},{status:404});
  const choices=await publishedEditionChoices(book,Number(raw));
  if(choices===null)return Response.json({error:"Editions unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
  return Response.json(choices,{headers:{"Cache-Control":"public, max-age=300, stale-while-revalidate=600"}});
}
