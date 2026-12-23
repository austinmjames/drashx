import {offlinePublicCatalog} from "@/lib/offline-public-catalog";

export async function GET(){
  return Response.json(offlinePublicCatalog(),{headers:{"Cache-Control":"private, no-store, max-age=0"}});
}
