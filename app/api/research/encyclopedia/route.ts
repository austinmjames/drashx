import {researchEncyclopediaSearch} from "@/lib/research-entity-catalog";
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request){
 try{
  const raw=await request.text();
  if(raw.length>600)return Response.json({error:"Invalid search"},{status:400,headers});
  let value:unknown;
  try{value=JSON.parse(raw);}catch{return Response.json({error:"Invalid search"},{status:400,headers});}
  if(!value||typeof value!=="object"||Array.isArray(value))return Response.json({error:"Invalid search"},{status:400,headers});
  const body=value as Record<string,unknown>;
  const result=researchEncyclopediaSearch(body.query,body.kind,body.perspective,body.page);
  return result?Response.json(result,{headers}):Response.json({error:"Invalid search"},{status:400,headers});
 }catch{return Response.json({error:"Research catalog unavailable"},{status:503,headers});}
}
