import {publicResearchPreviewImage} from "@/app/share/public-research-card";
import {publicWorkCardHeaders} from "@/app/share/public-work-card";
import {readPublicResearch} from "@/lib/public-research-data";
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const research=await readPublicResearch((await params).publicId);
 if(!research)return new Response(null,{status:404,headers:publicWorkCardHeaders});
 return publicResearchPreviewImage(research.snapshot);
}
