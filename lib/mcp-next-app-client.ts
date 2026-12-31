import {createClient} from "./supabase/server";
import type {McpAppClient} from "./mcp-app-session-adapter";

/** Unmounted Next server integration: create a fresh cookie-backed app
 * client for the actual request, never a service credential or raw bearer
 * supplied by an MCP client. No route calls this until QA/activation. */
export async function createMcpNextAppClient():Promise<McpAppClient|null>{
 const client=await createClient();
 if(!client)return null;
 return {
  auth:{
   getUser:()=>client.auth.getUser(),
   getClaims:()=>client.auth.getClaims(),
  },
  rpc:(operation,parameters)=>client.rpc(operation,parameters),
 };
}
