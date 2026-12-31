import {hashMcpOpaque,safeMcpCallbackOrigin,type McpAuthorizationIntent} from "./mcp-oauth-contract";

/** Defense-in-depth guard for a single already-verified request. The
 * callback is never inferred from a provider response, raw URL, or
 * registry-wide list. Rebuild the exact serialized redirect with the
 * verified original URI, state and fixed issuer. No credentials, route,
 * provider lookup or network activity. */
export function selectedMcpCallbackGuard(request:McpAuthorizationIntent,issuer:string){
 try{
  if(issuer!=="https://www.drashx.com/oauth"||typeof request.state!=="string"||
   !request.state.length||request.state.length>2048||/[\u0000-\u001f\u007f]/u.test(request.state))return null;
  if(typeof request.redirectUri!=="string"||request.redirectUri.length>2048)return null;
  const redirect=new URL(request.redirectUri);
  if(redirect.href!==request.redirectUri||!safeMcpCallbackOrigin(redirect.origin)||
    redirect.username||redirect.password||redirect.href.includes("#")||
    ["code","state","error","error_description","iss"].some(k=>redirect.searchParams.has(k)))return null;
  const original=redirect.href,origin=redirect.origin,state=request.state;
  return Object.freeze({
   origin,
   approved(location:string):boolean{
    try{
     if(typeof location!=="string"||location.length>16_384)return false;
     const target=new URL(location),params=target.searchParams;
     if(target.href!==location||target.origin!==origin||target.username||target.password||target.href.includes("#")||
       params.getAll("state").length!==1||params.get("state")!==state||
       params.getAll("iss").length!==1||params.get("iss")!==issuer)return false;
     const expected=new URL(original);
     const code=params.get("code");
     if(params.getAll("code").length===1&&!params.has("error")&&hashMcpOpaque("dxcode_",code)){
      expected.searchParams.set("code",code!);
     }else if(!params.has("code")&&params.getAll("error").length===1&&params.get("error")==="access_denied"){
      expected.searchParams.set("error","access_denied");
     }else return false;
     expected.searchParams.set("state",state);expected.searchParams.set("iss",issuer);
     return expected.href===location;
    }catch{return false;}
   }
  });
 }catch{return null;}
}
