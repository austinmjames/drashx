import { decodeWorkSummaries,isPublicWorkId,type WorkSummary } from "./public-work-publication";
export type ContributionTotals={projects:number;commentary:number;articles:number;translatedVerses:number;replies:number};
export type PortfolioState={enabled:boolean;revision:number;showWorks:boolean;showProjects:boolean;showCommentary:boolean;showArticles:boolean;selected:string[];candidates:WorkSummary[];eligible:{projects:number|null;commentary:number|null;articles:number|null}};
export type PublishedPortfolio={works:WorkSummary[];projects:number|null;commentary:number|null;articles:number|null};
const record=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const count=(v:unknown):number|null=>Number.isSafeInteger(v)&&Number(v)>=0?Number(v):null;
export function decodeContributionTotals(v:unknown):ContributionTotals|null{
 const r=record(v);if(!r)return null;
 const projects=count(r.projects),commentary=count(r.commentary),articles=count(r.articles),translatedVerses=count(r.translated_verses),replies=count(r.replies);
 return projects!==null&&commentary!==null&&articles!==null&&translatedVerses!==null&&replies!==null?{projects,commentary,articles,translatedVerses,replies}:null;
}
export function decodePortfolioState(v:unknown):PortfolioState|null{
 const r=record(v);if(!r||typeof r.enabled!=="boolean"||typeof r.show_works!=="boolean"||typeof r.show_project_count!=="boolean"||typeof r.show_commentary_count!=="boolean"||typeof r.show_article_count!=="boolean"||count(r.revision)===null||!Array.isArray(r.selected)||r.selected.length>50||!r.selected.every(isPublicWorkId)||new Set(r.selected).size!==r.selected.length||!Array.isArray(r.candidates))return null;
 const eligible=record(r.eligible);
 return {enabled:r.enabled,revision:Number(r.revision),showWorks:r.show_works,showProjects:r.show_project_count,showCommentary:r.show_commentary_count,showArticles:r.show_article_count,selected:r.selected,candidates:decodeWorkSummaries(r.candidates),eligible:{projects:count(eligible?.projects),commentary:count(eligible?.commentary),articles:count(eligible?.articles)}};
}
export function decodePublishedPortfolio(v:unknown):PublishedPortfolio|null{
 const r=record(v);if(!r||!Array.isArray(r.works)||r.works.length>50||[r.projects,r.commentary,r.articles].some(value=>value!==null&&count(value)===null))return null;
 return {works:decodeWorkSummaries(r.works),projects:count(r.projects),commentary:count(r.commentary),articles:count(r.articles)};
}
export function selectedPortfolioIds(values:FormDataEntryValue[]):string[]|null{
 if(values.length>50||!values.every(isPublicWorkId)||new Set(values).size!==values.length)return null;
 return values;
}
