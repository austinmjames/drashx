import {readPublicProfileShare} from '@/lib/public-identity-share-data';
import {identityCardImage} from '@/app/share/identity-card-image';
export async function GET(_request:Request,{params}:{params:Promise<{handle:string}>}){
 return identityCardImage(await readPublicProfileShare((await params).handle),true);
}
