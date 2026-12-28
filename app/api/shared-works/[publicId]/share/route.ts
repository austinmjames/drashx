import {readLinkShare} from "@/lib/public-work-data";
import {approvedLinkShareData} from "@/lib/link-share";
import {publicWorkShareVerse} from "@/lib/public-work-passage";
import {siteUrl} from "@/lib/site-url";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const work=await readLinkShare((await params).publicId);
 const share=work?approvedLinkShareData(work,siteUrl()):null;
 return share?Response.json({...share,verseText:work?publicWorkShareVerse(work):null},{headers}):Response.json({status:"unavailable"},{status:404,headers});
}
