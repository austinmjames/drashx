import {readPublishedProjectIdentity} from '@/lib/public-work-data';
import {projectShare} from '@/lib/public-identity-share';
import {identityCardImage} from '@/app/share/identity-card-image';
export async function GET(_request:Request,{params}:{params:Promise<{publicId:string}>}){
 return identityCardImage(projectShare(await readPublishedProjectIdentity((await params).publicId)),true);
}
