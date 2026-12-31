/** AUS-276: no HTTP transport, credential issuance or model call in this module. */
export type McpToolName="get_verse_original"|"search_passages"|"create_commentary_draft"|"create_translation_draft";
export type McpToolScope="scripture:read"|"draft:commentary"|"draft:translation";
const slug={type:"string",pattern:"^[a-z0-9]+(?:-[a-z0-9]+)*$",maxLength:64};
const chapter={type:"integer",minimum:1,maximum:200},verse={type:"integer",minimum:1,maximum:300};
const project={type:"integer",minimum:1,maximum:Number.MAX_SAFE_INTEGER};
const request={type:"string",pattern:"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"};
const osis={type:"string",pattern:"^[1-4]?[A-Za-z][A-Za-z0-9]{0,15}\\.[1-9][0-9]{0,2}\\.[1-9][0-9]{0,2}$",maxLength:32};
const hash={type:"string",pattern:"^sha256:[a-f0-9]{64}$"};
const body={type:"string",minLength:1,maxLength:8000};
const draftFields={projectId:project,requestId:request,sourceOsis:osis,sourceTextHash:hash,body};
const draftRequired=Object.keys(draftFields);
const schema=(properties:Record<string,unknown>,required:string[])=>({type:"object",properties,required,additionalProperties:false});
const annotations=(title:string,readOnly:boolean)=>({title,readOnlyHint:readOnly,destructiveHint:false,idempotentHint:true,openWorldHint:false});
export const MCP_TOOL_REGISTRY=[
 {name:"get_verse_original",title:"Read original scripture",description:"Read exact original-language verses from the reviewed public canon using canonical book and chapter/verse numbers. Returns original text and source attribution, not a translation.",scope:"scripture:read",annotations:annotations("Read original scripture",true),
  inputSchema:schema({bookSlug:slug,chapter,verseStart:verse,verseEnd:verse},["bookSlug","chapter","verseStart"])},
 {name:"search_passages",title:"Find scripture passages",description:"Find exact canonical verse references or loose original-script text within a selected reviewed public book. Does not search private projects or manuscripts.",scope:"scripture:read",annotations:annotations("Find scripture passages",true),
  inputSchema:schema({mode:{type:"string",enum:["reference","original_text"]},query:{type:"string",minLength:2,maxLength:120},bookSlug:slug,limit:{type:"integer",minimum:1,maximum:20}},["mode","query"])},
 {name:"create_commentary_draft",title:"Create private commentary draft",description:"Append an unverified AI draft to the authorized project's private review inbox, anchored to one exact source verse. Never edits, publishes, or replaces existing commentary. Reuse the same request ID to retry.",scope:"draft:commentary",annotations:annotations("Create private commentary draft",false),
  inputSchema:schema({...draftFields,title:{type:"string",maxLength:200}},draftRequired)},
 {name:"create_translation_draft",title:"Create private translation draft",description:"Append an unverified AI translation suggestion to the authorized project's private review inbox, anchored to one exact source verse. Never edits or publishes a translation. Reuse the same request ID to retry.",scope:"draft:translation",annotations:annotations("Create private translation draft",false),
  inputSchema:schema(draftFields,draftRequired)}
] as const;
export type McpToolDefinition=typeof MCP_TOOL_REGISTRY[number];
/** No privileged tools are advertised without the same per-request consent. */
export function mcpToolsForScopes(scopes:readonly McpToolScope[]){
 return MCP_TOOL_REGISTRY.filter(t=>scopes.includes(t.scope)).map(({scope:_scope,...definition})=>structuredClone(definition));
}
type GetArgs={bookSlug:string;chapter:number;verseStart:number;verseEnd?:number};
type SearchArgs={mode:"reference"|"original_text";query:string;bookSlug?:string;limit?:number};
type DraftArgs={projectId:number;requestId:string;sourceOsis:string;sourceTextHash:string;body:string;title?:string};
export type McpToolCall={name:"get_verse_original";args:GetArgs}|{name:"search_passages";args:SearchArgs}|
 {name:"create_commentary_draft"|"create_translation_draft";args:DraftArgs};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exactFields=(v:Record<string,unknown>,required:string[],optional:string[]=[])=>required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const str=(v:unknown,max:number):v is string=>typeof v==="string"&&Array.from(v).length<=max&&!/\p{Surrogate}|\u0000/u.test(v);
const matches=(v:unknown,re:string,max:number)=>str(v,max)&&new RegExp(re,"u").test(v);
export function parseMcpToolCall(name:unknown,value:unknown,scopes:readonly McpToolScope[]):McpToolCall|null{
 const tool=MCP_TOOL_REGISTRY.find(t=>t.name===name);if(!tool||!scopes.includes(tool.scope)||!obj(value))return null;
 if(name==="get_verse_original"){
  if(!exactFields(value,["bookSlug","chapter","verseStart"],["verseEnd"])||!matches(value.bookSlug,slug.pattern,64)||!int(value.chapter,1,200)||!int(value.verseStart,1,300)||
   (value.verseEnd!==undefined&&(!int(value.verseEnd,value.verseStart,300)||value.verseEnd-value.verseStart>=20)))return null;
  return {name,args:{bookSlug:value.bookSlug as string,chapter:value.chapter,verseStart:value.verseStart,verseEnd:value.verseEnd as number|undefined}};
 }
 if(name==="search_passages"){
  if(!exactFields(value,["mode","query"],["bookSlug","limit"])||(value.mode!=="reference"&&value.mode!=="original_text")||
   !str(value.query,120)||Array.from(value.query.trim()).length<2||
   (value.bookSlug!==undefined&&!matches(value.bookSlug,slug.pattern,64))||
   (value.mode==="original_text"&&value.bookSlug===undefined)||(value.limit!==undefined&&!int(value.limit,1,20)))return null;
  return {name,args:{mode:value.mode,query:value.query,bookSlug:value.bookSlug as string|undefined,limit:value.limit as number|undefined}};
 }
 if(name==="create_commentary_draft"||name==="create_translation_draft"){
  if(!exactFields(value,draftRequired,name==="create_commentary_draft"?["title"]:[])||!int(value.projectId,1,Number.MAX_SAFE_INTEGER)||
   !matches(value.requestId,request.pattern,36)||!matches(value.sourceOsis,osis.pattern,32)||!matches(value.sourceTextHash,hash.pattern,71)||
   !str(value.body,8000)||!value.body.trim()||/\{\{fn:\d+\}\}/u.test(value.body)||
   (value.title!==undefined&&(!str(value.title,200)||value.title.trim()!==value.title)))return null;
  return {name,args:{projectId:value.projectId,requestId:value.requestId as string,sourceOsis:value.sourceOsis as string,
    sourceTextHash:value.sourceTextHash as string,body:value.body,title:value.title as string|undefined}};
 }
 return null;
}
