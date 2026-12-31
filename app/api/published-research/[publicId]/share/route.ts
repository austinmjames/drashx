import {readPublicResearch} from "@/lib/public-research-data";
import {approvedResearchShareData} from "@/lib/public-research-share";
import {readPublishedProjectIdentity} from "@/lib/public-work-data";
import {siteUrl} from "@/lib/site-url";

const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const research=await readPublicResearch((await params).publicId);
 // Only the project's own public title is read; a private project has none.
 const project=research&&await readPublishedProjectIdentity(research.projectPublicId);
 const share=research&&approvedResearchShareData(research.publicId,research.snapshot,siteUrl(),project?.title);
 return share?Response.json(share,{headers}):Response.json({status:"unavailable"},{status:404,headers});
}
