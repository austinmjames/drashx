import {offlinePublicBook} from "@/lib/offline-public-catalog";

export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;
  const book=offlinePublicBook(slug);
  if(!book)return Response.json({error:"Not found"},{status:404,headers:{"Cache-Control":"no-store"}});
  return Response.json(book,{headers:{"Cache-Control":"private, no-store, max-age=0"}});
}
