import {readPublishedProjectIdentity,readPublishedWork} from "@/lib/public-work-data";
import {workEmbedHtml,workEmbedPolicy} from "@/lib/public-work-embed";
import {siteUrl} from "@/lib/site-url";

const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex","X-Content-Type-Options":"nosniff"};

/** Commentary only, read as a signed-out visitor every time, so unpublishing takes effect at the next load. */
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const work=await readPublishedWork((await params).publicId);
 if(!work||work.kind!=="commentary")return new Response("Not found",{status:404,headers:{...headers,"Content-Type":"text/plain; charset=utf-8","X-Frame-Options":"DENY"}});
 const project=await readPublishedProjectIdentity(work.projectId);
 return new Response(workEmbedHtml(work,siteUrl(),project?.title??null),{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":workEmbedPolicy}});
}
