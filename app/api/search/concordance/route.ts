import {loadStrongConcordance} from "@/lib/load-strong-concordance";
import {findConcordanceLexemes} from "@/lib/strong-concordance-catalog";
import {isJsonRequest,readSmallJson,RequestBodyTooLarge} from "@/lib/request-json";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"};
const invalid=(status=400)=>Response.json({error:"Invalid search"},{status,headers});
export async function POST(request:Request){
 if(request.headers.get("sec-fetch-site")==="cross-site"||!isJsonRequest(request))return invalid(415);
 let input:unknown;
 try{input=await readSmallJson(request,1024);}catch(error){return invalid(error instanceof RequestBodyTooLarge?413:400);}
 if(!input||typeof input!=="object"||Array.isArray(input))return invalid();
 const {id,after,query,language}=input as {id?:unknown;after?:unknown;query?:unknown;language?:unknown};
 if(query!==undefined){
  if(id!==undefined||after!==undefined||typeof query!=="string"||!query.trim()||query.length>100||(language!==undefined&&language!=="he"&&language!=="grc"))return invalid();
  try{return Response.json({query:query.trim(),matches:findConcordanceLexemes(query,language)},{headers});}
  catch{return Response.json({error:"Lexical search unavailable"},{status:503,headers});}
 }
 if(after!==undefined&&(typeof after!=="number"||!Number.isSafeInteger(after)||after<0))return invalid();
 const result=await loadStrongConcordance(id,typeof after==="number"?after:0);
 if(!result)return invalid();
 return Response.json(result,{headers});
}
