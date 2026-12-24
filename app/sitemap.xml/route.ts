import { sitemapIndexResponse } from "@/lib/sitemap";
import { publicWorkSitemapCount } from "@/lib/public-work-data";
export async function GET(){
 const count=await publicWorkSitemapCount();
 const response=sitemapIndexResponse(Array.from({length:Math.min(49995,Math.ceil(count/1000))},(_,i)=>"/sitemap-published-works.xml?page="+(i+1)));
 response.headers.set("Cache-Control","no-store");return response;
}
