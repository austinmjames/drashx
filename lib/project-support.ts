/** An optional public external funding destination, not a payment integration.
 * Reject credentials, whitespace/control/bidi characters, ambiguous authority,
 * protocol-relative URLs, IP literals and local hostnames. Never fetch it. */
export const PROJECT_SUPPORT_URL_MAX=1000;
const dns=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
export function projectSupportUrl(input:unknown):string|null{
 if(typeof input!=="string")return null;
 if(input==="")return "";
 if(input.length>PROJECT_SUPPORT_URL_MAX||!/^https?:\/\//iu.test(input)||/[\p{Cc}\p{Cf}\p{Cs}\p{Z}\\]/u.test(input))return null;
 const authority=input.match(/^https?:\/\/([^/?#]+)/iu)?.[1];if(!authority||/[@%]/u.test(authority))return null;
 try{const url=new URL(input);if(!["http:","https:"].includes(url.protocol)||url.username||url.password||!dns.test(url.hostname)||url.hostname.endsWith(".localhost")||url.hostname.endsWith(".local")||url.port==="0"||url.href.length>PROJECT_SUPPORT_URL_MAX)return null;return url.href;}catch{return null;}
}
export type ProjectSupportState={url:string;revision:number;published:boolean};
export function decodeProjectSupportState(raw:unknown):ProjectSupportState|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;const url=projectSupportUrl(r.url);
 return url!==null&&typeof r.revision==="number"&&Number.isSafeInteger(r.revision)&&r.revision>=0&&typeof r.published==="boolean"?{url,revision:r.revision,published:r.published}:null;
}
