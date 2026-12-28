import {readPublishedWork,readPublishedProjectIdentity} from "@/lib/public-work-data";
import {approvedWorkShareData} from "@/lib/public-work-sharing";
import {publicWorkShareVerse} from "@/lib/public-work-passage";
import {siteUrl} from "@/lib/site-url";

const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const work=await readPublishedWork((await params).publicId);
 if(!work)return Response.json({status:"unavailable"},{status:404,headers});
 // Read only separately public project identity. No current private project title,
 // user religion, raw manuscript or unpublished data is ever included.
 const project=await readPublishedProjectIdentity(work.projectId);
 const share=approvedWorkShareData(work,siteUrl(),project?.title);
 return share?Response.json({...share,verseText:work?publicWorkShareVerse(work):null},{headers}):Response.json({status:"unavailable"},{status:404,headers});
}
