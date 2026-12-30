import { readPublishedWork } from "@/lib/public-work-data";
import { publicWorkPreviewImage, publicWorkCardHeaders } from "@/app/share/public-work-card";
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const work=await readPublishedWork((await params).publicId);
 if(!work)return new Response(null,{status:404,headers:publicWorkCardHeaders});
 return publicWorkPreviewImage(work.kind,work.title,work.reference,work.body);
}
