import {searchStrongLexicon} from "@/lib/search-strong-lexicon";
export async function POST(request:Request){
 const headers={"Cache-Control":"private, no-store"};
 let data:unknown;
 try{const raw=await request.text();if(raw.length>500)return Response.json({error:"Invalid search"},{status:400,headers});data=JSON.parse(raw);}catch{return Response.json({error:"Invalid search"},{status:400,headers});}
 if(!data||typeof data!=="object"||Array.isArray(data))return Response.json({error:"Invalid search"},{status:400,headers});
 const result=searchStrongLexicon((data as {query?:unknown}).query);
 if(!result)return Response.json({error:"Invalid search"},{status:400,headers});
 return Response.json(result,{headers});
}
