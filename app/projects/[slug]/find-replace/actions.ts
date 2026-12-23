'use server';
import {createHash} from 'node:crypto';
import {currentUser} from '@/lib/supabase/server';
import {readNamedProjectTranslations} from '@/lib/named-project-translations-server';
import {rowMatches,replaceRow,type StoredReplaceRow,type ReplaceScope,type LocatedMatch} from '@/lib/manuscript-replacement';
import type {ReplaceOptions} from '@/lib/find-replace';
import {projectPassageHref} from '@/lib/project-passage';
import {revalidatePath} from 'next/cache';
export type ReplaceRequest={workId:number;editionId:number;bookId:number|null;scope:ReplaceScope;query:string;replacement:string;options:ReplaceOptions};
export type PreviewMatch={id:string;kind:StoredReplaceRow['kind'];place:string;field:string;context:string;before:string;after:string;href:string};
export type PreviewResult={ok:true;matches:PreviewMatch[];digest:string;truncated:boolean}|{ok:false;error:string};
const hash=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const positive=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
function validRequest(p:ReplaceRequest){return p&&positive(p.workId)&&positive(p.editionId)&&(p.bookId===null||positive(p.bookId))&&['translation','commentary','article','all'].includes(p.scope)&&typeof p.query==='string'&&p.query.trim()&&p.query.length<=500&&typeof p.replacement==='string'&&p.replacement.length<=500&&!/[\r\n{}]/u.test(p.replacement)&&!/[\ud800-\udfff]/u.test(p.query+p.replacement)&&p.options&&['matchCase','wholeWord','preserveCase'].every(k=>typeof p.options[k as keyof ReplaceOptions]==='boolean');}
async function context(slug:string){
 if(process.env.DRASHX_MANUSCRIPT_REPLACE_ENABLED!=='1'||typeof slug!=='string'||slug.length>150)throw Error('Find & Replace unavailable');
 const {supabase,user}=await currentUser();if(!supabase||!user)throw Error('Sign in to continue');
 const {data:project}=await supabase.from('projects').select('id,slug').eq('slug',slug).maybeSingle();
 if(!project||(await supabase.rpc('manuscript_replace_available')).data!==true)throw Error('Find & Replace unavailable');
 return {supabase,project};
}
async function makePreview(slug:string,p:ReplaceRequest){
 if(!validRequest(p))throw Error('Enter valid literal text and select a named translation');
 const {supabase,project}=await context(slug);
 const edition=await readNamedProjectTranslations(supabase,project.id,p.workId);
 if(edition.state!=='ready'||!edition.items.some(e=>e.workId===p.workId&&e.editionId===p.editionId&&e.consistent))throw Error('Selected category or edition unavailable');
 const {data,error}=await supabase.rpc('manuscript_replace_preview',{p_project:project.id,p_work:p.workId,p_edition:p.editionId,p_kind:p.scope,p_book:p.bookId});
 if(error||!data||!Array.isArray(data.rows))throw Error('Cannot preview this manuscript');
 const rows=data.rows as StoredReplaceRow[];
 const matches:PreviewMatch[]=[], located=new Map<string,{row:StoredReplaceRow;match:LocatedMatch}>();
 let truncated=data.truncated===true;
 for(const row of rows){
  for(const m of rowMatches(row,p.query,p.replacement,p.options)){
   if(matches.length>=500){truncated=true;break;}
   const id=hash([project.id,p,row.record,row.kind,row.id,m]);
   const href=row.kind==='article'?`/projects/${encodeURIComponent(slug)}/articles?article=${row.id}`:projectPassageHref(slug,row.book_slug,row.chapter??1,row.verse??undefined);
   matches.push({id,kind:row.kind,place:row.place,field:m.field==='body_doc'?'body':m.field,context:m.context,before:m.before,after:m.after,href});located.set(id,{row,match:m});
  }
  if(truncated)break;
 }
 return {supabase,project,matches,located,truncated,digest:hash([project.id,p,edition.items[0]?.revision,matches.map(m=>m.id),truncated])};
}
export async function previewManuscriptReplacement(slug:string,p:ReplaceRequest):Promise<PreviewResult>{
 try{const {matches,digest,truncated}=await makePreview(slug,p);return {ok:true,matches,digest,truncated};}catch(e){return {ok:false,error:e instanceof Error?e.message:'Preview unavailable'};}
}
export async function commitManuscriptReplacement(slug:string,p:ReplaceRequest,digest:string,selected:string[]){
 try {
  if(!Array.isArray(selected)||!selected.length||selected.length>500||new Set(selected).size!==selected.length||selected.some(s=>typeof s!=='string'||! /^[0-9a-f]{64}$/.test(s)))throw Error('Select reviewed matches');
  const current=await makePreview(slug,p);
  if(current.truncated||digest!==current.digest||selected.some(id=>!current.located.has(id)))throw Error('Preview changed or incomplete. Preview again; no text was replaced.');
  const groups=new Map<string,{row:StoredReplaceRow;matches:LocatedMatch[]}>();
  for(const id of selected){const {row,match}=current.located.get(id)!;const k=`${row.kind}:${row.id}`;const group=groups.get(k)??{row,matches:[]};group.matches.push(match);groups.set(k,group);}
  const changes=[...groups.values()].map(({row,matches})=>({kind:row.kind,id:row.id,before:row.record,after:replaceRow(row,matches)}));
  const {data,error}=await current.supabase.rpc('manuscript_replace_commit',{p_project:current.project.id,p_work:p.workId,p_edition:p.editionId,p_kind:p.scope,p_book:p.bookId,p_changes:changes});
  if(error||typeof data!=='string')throw Error('A record changed or replacement was rejected. No text was replaced.');
  revalidatePath(`/projects/${slug}`,'layout');return {ok:true as const,batch:data,count:selected.length};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'Replacement unavailable'};}
}
export async function undoManuscriptReplacement(slug:string,p:Pick<ReplaceRequest,'workId'|'editionId'>,batch:string){
 try{if(!p||!positive(p.workId)||!positive(p.editionId)||typeof batch!=='string'||! /^[0-9a-f-]{36}$/.test(batch))throw Error('Undo unavailable');const {supabase,project}=await context(slug);
  const {data,error}=await supabase.rpc('manuscript_replace_undo',{p_project:project.id,p_work:p.workId,p_edition:p.editionId,p_batch:batch});
  if(error||data!==true)throw Error('Undo could not complete because a record changed or access ended. No text was restored.');revalidatePath(`/projects/${slug}`,'layout');return {ok:true as const};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'Undo unavailable'};}
}
