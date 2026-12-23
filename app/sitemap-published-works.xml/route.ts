import { entrySitemapResponse } from "@/lib/sitemap";
import { publicWorkSitemap } from "@/lib/public-work-data";
export async function GET(request:Request){
 const page=Number(new URL(request.url).searchParams.get("page")??1);
 if(!Number.isSafeInteger(page)||page<1||page>50000)return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
 const response=entrySitemapResponse(await publicWorkSitemap(page),"published works");
 response.headers.set("Cache-Control","no-store");return response;
}
