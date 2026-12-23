import {researchEntitySearch} from "@/lib/research-entity-catalog";
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request){
 let body:Record<string,unknown>;
 try{const raw=await request.text();if(raw.length>600)return Response.json({error:"Invalid search"},{status:400,headers});const value=JSON.parse(raw);if(!value||typeof value!=="object"||Array.isArray(value))return Response.json({error:"Invalid search"},{status:400,headers});body=value;}catch{return Response.json({error:"Invalid search"},{status:400,headers});}
 try{
  const result=researchEntitySearch(body.query,body.kind,body.page);
  return result?Response.json(result,{headers}):Response.json({error:"Invalid search"},{status:400,headers});
 }catch{return Response.json({error:"Research catalog unavailable"},{status:503,headers});}
}
