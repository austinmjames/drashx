import { connection } from "next/server";
import { stagingQaIdentity } from "@/lib/staging-qa-identity.mjs";

// No user details, secret, database URL or service credential is returned.
// The dedicated staging deployment must still pass Vercel Deployment Protection.
export async function GET(){
 await connection();
 // The guarded isolated source-file build can embed its exact public commit SHA.
 // Runtime deployment/project/database checks remain mandatory.
 const identity=stagingQaIdentity(process.env,process.env.NEXT_PUBLIC_DRASHX_QA_BUILD_COMMIT);
 const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"};
 return identity?Response.json(identity,{headers}):new Response(null,{status:404,headers});
}
