import { projectPassageHref } from "./project-passage";
export type ReviewMode = "unresolved"|"mentions";
export type ReviewQuery = {mode:ReviewMode;project?:string;before?:string;beforeId?:number};
export type ReviewRow = {reply_id:number;project_id:number;project_slug:string;project_title:string;book_slug:string;book_title:string;chapter_number:number;verse_number:number;commentary_id:number;commentary_title:string;reply_author_id:string;reply_snippet:string;created_at:string;edited_at:string|null;resolved_at:string|null;read_at:string|null;unresolved_on_mine:boolean;mentioned:boolean;can_resolve:boolean};
export type MentionTarget = {user_id:string;label:string};
export type ReviewSummary = {unresolved:number;mentions:number;unread:number;attention:number};
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function validReviewId(value:unknown) {const n=typeof value==="number"?value:typeof value==="string"&&/^\d{1,15}$/.test(value)?Number(value):NaN;return Number.isSafeInteger(n)&&n>0?n:null;}
function validTime(value:unknown){return typeof value==="string"&&value.length<=48&&/^\d{4}-\d\d-\d\dT/.test(value)&&Number.isFinite(Date.parse(value))?value:undefined;}
export function parseReviewQuery(input:Record<string,unknown>):ReviewQuery {
 const project=typeof input.project==="string"&&input.project.length<=160&&slug.test(input.project)?input.project:undefined;
 const before=validTime(input.before),beforeId=validReviewId(input.beforeId);
 return {mode:input.mode==="mentions"?"mentions":"unresolved",...(project?{project}:{}),...(before&&beforeId?{before,beforeId}:{})};
}
export function reviewHref(query:ReviewQuery,anchor?:number){const params=new URLSearchParams();if(query.mode!=="unresolved")params.set("mode",query.mode);if(query.project)params.set("project",query.project);if(query.before&&query.beforeId){params.set("before",query.before);params.set("beforeId",String(query.beforeId));}return "/review"+(params.size?"?"+params:"")+(anchor&&validReviewId(anchor)?`#review-reply-${anchor}`:"");}
/** Review stays on the active project. A different legacy project query does not change that project. */
export function reviewProjectScope(requested:string|undefined,active:string|null,accessible:readonly string[]){
 if(active&&accessible.includes(active))return {project:active,redirect:Boolean(requested&&requested!==active)};
 if(requested&&accessible.includes(requested))return {project:requested,redirect:false};
 return {project:null,redirect:false};
}
export function safeReviewReturn(raw:unknown){if(typeof raw!=="string"||raw.length>500)return undefined;try{const url=new URL(raw,"https://drashx.com");if(url.origin!=="https://drashx.com"||url.pathname!=="/review"||!raw.startsWith("/review"))return undefined;const match=/^#review-reply-(\d{1,15})$/.exec(url.hash);return reviewHref(parseReviewQuery(Object.fromEntries(url.searchParams)),match?validReviewId(match[1])??undefined:undefined);}catch{return undefined;}}
export function reviewTargetHref(row:Pick<ReviewRow,"reply_id"|"project_slug"|"book_slug"|"chapter_number"|"verse_number"|"commentary_id">,back:ReviewQuery){
 if(!slug.test(row.project_slug)||!slug.test(row.book_slug)||!validReviewId(row.reply_id)||!validReviewId(row.commentary_id)||!validReviewId(row.chapter_number)||!validReviewId(row.verse_number))return null;
 const url=new URL(projectPassageHref(row.project_slug,row.book_slug,Number(row.chapter_number),Number(row.verse_number)),"https://drashx.com");url.searchParams.set("commentary",String(row.commentary_id));url.searchParams.set("reply",String(row.reply_id));url.searchParams.set("reviewReturn",reviewHref(back,row.reply_id));return url.pathname+url.search+url.hash;
}
export function parseMentionTargets(raw:unknown):MentionTarget[]|null {
 if(!Array.isArray(raw)||raw.length>5)return null;const seen=new Set<string>();const out:MentionTarget[]=[];
 for(const value of raw){if(typeof value!=="object"||value===null||Array.isArray(value))return null;const r=value as Record<string,unknown>;if(typeof r.user_id!=="string"||!uuid.test(r.user_id)||seen.has(r.user_id)||typeof r.label!=="string"||r.label.length<2||r.label.length>80||!r.label.startsWith("@")||/[\u0000-\u001f\u007f]/.test(r.label))return null;seen.add(r.user_id);out.push({user_id:r.user_id,label:r.label});}
 return out;
}
export function mentionsInBody(body:string,targets:readonly MentionTarget[]) {return targets.filter(t=>body.includes(t.label));}
export function activeMentionQuery(body:string,caret:number){const prefix=body.slice(0,Math.max(0,Math.min(caret,body.length)));const match=/(?:^|\s)(@[^\s@]{0,79})$/.exec(prefix);return match?{query:match[1],start:prefix.length-match[1].length,end:prefix.length}:null;}
export function mentionChoices(candidates:readonly MentionTarget[],query:string){const needle=query.toLocaleLowerCase("en-US");return candidates.filter(c=>c.label.toLocaleLowerCase("en-US").includes(needle)).slice(0,5);}
