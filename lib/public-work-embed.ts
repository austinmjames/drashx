import {isPublicWorkId,publicWorkPath,type PublishedWork} from "./public-work-publication";
import {plainWorkText,publicWorkShareTitle} from "./public-work-sharing";

/** Other sites can frame approved public commentary (#202). Only this exact address may be framed: everything else stays DENY. */
export const workEmbedPath=(id:string)=>publicWorkPath(id)+"/embed";
export const isWorkEmbedPath=(path:string)=>{const match=/^\/published-works\/([^/]+)\/embed$/.exec(path);return !!match&&isPublicWorkId(match[1]);};
/** Enforced, unlike the site's report-only policy: the page needs nothing but its own small stylesheet. */
export const workEmbedPolicy="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors https:";

export const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");

/** What a writer pastes into their own site. Null unless the link is one public work on a web address. */
export function workEmbedCode(url:string,title:string):string|null{
 let parsed:URL;try{parsed=new URL(url);}catch{return null;}
 const id=parsed.pathname.split("/")[2];
 if(!["https:","http:"].includes(parsed.protocol)||parsed.username||parsed.password||parsed.search||parsed.hash||!isPublicWorkId(id)||parsed.pathname!==publicWorkPath(id))return null;
 return `<iframe src="${escapeHtml(parsed.origin+workEmbedPath(id))}" title="${escapeHtml(title)}" width="100%" height="320" style="border:0" loading="lazy" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>`;
}

// Browser system colors follow the reader's light or dark setting, and fonts are the reader's own: nothing is loaded.
const style=`:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;padding:16px;background:Canvas;color:CanvasText;font:16px/1.65 system-ui,sans-serif;overflow-wrap:anywhere}h1{margin:0;font-size:20px;line-height:1.35}p{margin:12px 0;white-space:pre-wrap}.by{margin:4px 0;font-size:13px;line-height:1.5}a{color:LinkText;display:inline-flex;align-items:center;min-height:44px}a:focus-visible{outline:2px solid currentColor;outline-offset:2px}`;

/** A whole page of escaped text. It has no script, image, font, form or account. */
export function workEmbedHtml(work:PublishedWork,origin:string,projectTitle:string|null):string{
 const title=publicWorkShareTitle(work.kind,work.title,work.reference),url=origin+publicWorkPath(work.id);
 const credit=[work.byline?"By "+work.byline:"",projectTitle??""].filter(Boolean);
 const text=plainWorkText(work.body).split(/\n{2,}/).map(part=>part.trim()).filter(Boolean);
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)} · DrashX</title><link rel="canonical" href="${escapeHtml(url)}"><style>${style}</style></head><body><main><p class="by" dir="auto">${escapeHtml(work.reference)}</p><h1 dir="auto">${escapeHtml(title)}</h1>${credit.map(line=>`<p class="by" dir="auto">${escapeHtml(line)}</p>`).join("")}${text.map(part=>`<p dir="auto">${escapeHtml(part)}</p>`).join("")}<a href="${escapeHtml(url)}" target="_blank" rel="noopener">Read more on DrashX</a></main></body></html>`;
}
