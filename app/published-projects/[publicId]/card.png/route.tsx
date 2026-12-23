import {readPublishedProjectIdentity} from '@/lib/public-work-data';
import {publicProjectPreviewImage} from '@/app/share/public-project-card';
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 const project=await readPublishedProjectIdentity((await params).publicId);
 if(!project)return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow'}});
 return publicProjectPreviewImage(project.title,project.badge);
}
