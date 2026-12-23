import {loadStrongConcordance} from "@/lib/load-strong-concordance";
export async function POST(request:Request){
 let input:unknown;
 try{const raw=await request.text();if(raw.length>500)return Response.json({error:"Invalid search"},{status:400});input=JSON.parse(raw);}catch{return Response.json({error:"Invalid search"},{status:400});}
 if(!input||typeof input!=="object")return Response.json({error:"Invalid search"},{status:400});
 const {id,after}=input as {id?:unknown;after?:unknown};
 if(after!==undefined&&(typeof after!=="number"||!Number.isSafeInteger(after)||after<0))return Response.json({error:"Invalid search"},{status:400});
 const result=await loadStrongConcordance(id,typeof after==="number"?after:0);
 if(!result)return Response.json({error:"Invalid search"},{status:400,headers:{"Cache-Control":"no-store"}});
 return Response.json(result,{headers:{"Cache-Control":"private, no-store"}});
}
