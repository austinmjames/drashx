import { readPublishedWork } from "@/lib/public-work-data";
import { publicWorkPreviewImage } from "@/app/share/public-work-card";
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const work=await readPublishedWork((await params).publicId);
 if(!work)return new Response(null,{status:404,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex"}});
 return publicWorkPreviewImage(work.kind,work.title,work.reference,work.body);
}
