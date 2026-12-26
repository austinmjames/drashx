import { publicReleases } from "@/data/public-releases";
import { releaseCard } from "@/app/share/release-card";
export async function GET(_request:Request,{params}:{params:Promise<{version:string}>}){
 const {version}=await params,entry=publicReleases.find(r=>r.version===version);
 if(!entry)return new Response(null,{status:404});
 return releaseCard(entry.title,entry.displayDate,entry.version);
}
