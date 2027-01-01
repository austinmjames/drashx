'use server';
import {createHash} from 'node:crypto';
import {currentUser} from '@/lib/supabase/server';
import {readNamedProjectTranslations} from '@/lib/named-project-translations-server';
import {normalizeNamedTranslation,parseNamedTranslationMetadata,type NamedTranslationMetadata} from '@/lib/named-project-translations';
import {parseProjectTranslationBase,type ProjectTranslationBase} from '@/lib/project-translation-base';
import {rowMatches,replaceRow,type StoredReplaceRow,type ReplaceScope,type ReplaceKind,type LocatedMatch} from '@/lib/manuscript-replacement';
import type {ReplaceOptions} from '@/lib/find-replace';
import {projectPassageHref} from '@/lib/project-passage';
import {revalidatePath} from 'next/cache';
import catalog from '@/data/texts/catalog.json';
import {asvMatchingVerses,asvSource,withAsvBody} from '@/lib/asv-replace-source';

export type ReplaceRequest={workId:number;editionId:number|null;revision:number;baseEdition:ProjectTranslationBase;bookId:number|null;scope:ReplaceScope;query:string;replacement:string;options:ReplaceOptions};
export type ReplaceReceiptRequest={workId:number;editionId:number};
export type PreviewMatch={id:string;kind:StoredReplaceRow['kind'];place:string;field:string;context:string;before:string;after:string;href:string};
export type PreviewResult={ok:true;matches:PreviewMatch[];digest:string;truncated:boolean;editedOnly:boolean;asvMissing:number}|{ok:false;error:string};
const MAX_MATCHES=4000, MAX_RECORDS=2000, PAGE_SIZE=600, MAX_PAGES=200, ASV_BATCH=500;
const kinds:ReplaceKind[]=['article','commentary','translation'];
const hash=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
function validRequest(p:ReplaceRequest){return p&&positive(p.workId)&&(p.editionId===null?p.revision===0:positive(p.editionId)&&positive(p.revision))&&parseProjectTranslationBase(p.baseEdition)&&(p.bookId===null||positive(p.bookId))&&['translation','commentary','article','all'].includes(p.scope)&&typeof p.query==='string'&&p.query.trim()&&p.query.length<=500&&typeof p.replacement==='string'&&p.replacement.length<=500&&!/[\r\n{}]/u.test(p.replacement)&&!/[\ud800-\udfff]/u.test(p.query+p.replacement)&&p.options&&['matchCase','wholeWord','preserveCase'].every(k=>typeof p.options[k as keyof ReplaceOptions]==='boolean');}
async function context(slug:string){
 if(process.env.DRASHX_MANUSCRIPT_REPLACE_ENABLED!=='1'||typeof slug!=='string'||slug.length>150)throw Error('Find & Replace unavailable');
 const {supabase,user}=await currentUser();if(!supabase||!user)throw Error('Sign in to continue');
 const {data:project}=await supabase.from('projects').select('id,slug').eq('slug',slug).maybeSingle();
 if(!project||(await supabase.rpc('manuscript_replace_available')).data!==true)throw Error('Find & Replace unavailable');
 return {supabase,project};
}
async function makePreview(slug:string,p:ReplaceRequest){
 if(!validRequest(p))throw Error('Enter valid literal text and select a translation');
 const {supabase,project}=await context(slug);
 const edition=await readNamedProjectTranslations(supabase,project.id,p.workId);
 const selected=edition.state==='ready'&&edition.items.find(e=>e.workId===p.workId&&e.editionId===p.editionId&&e.revision===p.revision&&e.baseEdition===p.baseEdition&&e.consistent);
 if(!selected||edition.state!=='ready')throw Error('Selected translation changed. Reload and preview again.');
 if(p.editionId===null&&(p.scope!=='translation'||!['standard','asv-1901'].includes(p.baseEdition)||!edition.editable))throw Error('Start a new translation from the standard base before replacing text.');
 if(p.scope==='translation'&&!edition.editable)throw Error('You cannot edit this translation.');
 const searchedKinds=p.scope==='all'?kinds.filter(k=>k!=='translation'||edition.editable):[p.scope];
 const searchesAsv=p.baseEdition==='asv-1901'&&searchedKinds.includes('translation');
 let editedOnly=false,expectedSourceCount:number|null=null,asv:ReturnType<typeof asvSource>=null;
 if((p.baseEdition==='standard'||searchesAsv)&&searchedKinds.includes('translation')){
  const sourceBooks=catalog.books.filter(b=>b.work===selected.workSlug);
  if(p.bookId===null){expectedSourceCount=sourceBooks.reduce((sum,b)=>sum+b.verses,0);if(searchesAsv)asv=asvSource(selected.workSlug,null);}
  else{
   const {data:book,error}=await supabase.from('books').select('slug,work_id').eq('id',p.bookId).eq('work_id',p.workId).maybeSingle();
   const native=!error&&book&&sourceBooks.find(b=>b.slug===book.slug);
   if(!native)throw Error('Selected book unavailable.');
   expectedSourceCount=native.verses;if(searchesAsv)asv=asvSource(selected.workSlug,native.slug);
  }
  // The ASV is counted against its own copy, not against a database edition.
  if(searchesAsv){expectedSourceCount=null;if(!asv)throw Error('The original ASV text could not be read. No text was replaced.');}
 }
 const matches:PreviewMatch[]=[], located=new Map<string,{row:StoredReplaceRow;match:LocatedMatch}>();
 let truncated=false,records=0;
 /** False once the review is full. */
 function addMatches(row:StoredReplaceRow){
  const found=rowMatches(row,p.query,p.replacement,p.options);
  if(!found.length)return true;
  if(records>=MAX_RECORDS)return false;
  records++;
  for(const m of found){
   if(matches.length>=MAX_MATCHES)return false;
   const id=hash([project.id,p,row.record,row.kind,row.id,m]);
   const href=row.kind==='article'?`/projects/${encodeURIComponent(slug)}/articles?article=${row.id}`:projectPassageHref(slug,row.book_slug,row.chapter??1,row.verse??undefined);
   matches.push({id,kind:row.kind,place:row.place,field:m.field==='body_doc'?'body':m.field,context:m.context,before:m.before,after:m.after,href});located.set(id,{row,match:m});
  }
  return true;
 }
 outer:for(const kind of searchedKinds){
  let after:number|null=null;
  for(let page=0;page<MAX_PAGES;page++){
   const {data,error}:{data:{rows:unknown[];next:unknown;sourceCount:unknown}|null;error:unknown}=await supabase.rpc('manuscript_replace_preview_page_v2',{p_project:project.id,p_work:p.workId,p_edition:p.editionId,p_revision:p.revision,p_base:p.baseEdition,p_kind:kind,p_book:p.bookId,p_after:after,p_limit:PAGE_SIZE});
   if(error||!data||!Array.isArray(data.rows)||data.rows.length>PAGE_SIZE)throw Error('Cannot preview this manuscript. No text was replaced.');
   if(after===null&&kind==='translation'&&expectedSourceCount!==null&&data.sourceCount!==expectedSourceCount)throw Error('The native translation is incomplete. Matches could not be verified.');
   const rows=data.rows as StoredReplaceRow[];
   let last:number=after??0;
   for(const row of rows){
    if(!row||row.kind!==kind||!positive(row.id)||row.id<=last||!row.record||typeof row.record.body!=='string')throw Error('Incomplete preview. Try again.');
    last=row.id;
    if(!addMatches(row)){truncated=true;break outer;}
   }
   if(data.next===null)break;
   if(!positive(data.next)||data.next!==last||!rows.length)throw Error('Incomplete preview. Try again.');
   after=data.next;
   if(page===MAX_PAGES-1)throw Error('The search could not be completed. Select one book and try again.');
  }
 }
 // Verses still in their original ASV wording. The app has the text; the database has each verse's current state.
 if(asv&&!truncated){
  const wanted=asvMatchingVerses(asv.bodies,p.query,p.replacement,p.options);
  // Asked even with no match, so an older database is reported instead of looking like a complete search.
  asvRows:for(let start=0;start===0||start<wanted.length;start+=ASV_BATCH){
   const osis=wanted.slice(start,start+ASV_BATCH);
   const {data,error}:{data:unknown;error:{code?:string}|null}=await supabase.rpc('manuscript_replace_asv_rows',{p_project:project.id,p_work:p.workId,p_edition:p.editionId,p_revision:p.revision,p_book:p.bookId,p_osis:osis});
   if(error?.code==='PGRST202'&&p.editionId!==null){editedOnly=true;break;}
   if(error||!Array.isArray(data)||data.length>osis.length)throw Error('The original ASV text cannot be searched right now. No text was replaced.');
   for(const value of data){
    const row=withAsvBody(value,asv.bodies);
    if(!row)throw Error('Incomplete preview. Try again.');
    if(!addMatches(row)){truncated=true;break asvRows;}
   }
  }
  const order=(m:PreviewMatch)=>kinds.indexOf(m.kind)*1e12+located.get(m.id)!.row.id;
  matches.sort((a,b)=>order(a)-order(b));
 }
 const asvMissing=asv&&!editedOnly?asv.missing:0;
 return {supabase,project,matches,located,truncated,editedOnly,asvMissing,metadataAvailable:selected.metadataAvailable===true,digest:hash([project.id,p,matches.map(m=>m.id),truncated,editedOnly])};
}
export async function previewManuscriptReplacement(slug:string,p:ReplaceRequest):Promise<PreviewResult>{
 try{const {matches,digest,truncated,editedOnly,asvMissing}=await makePreview(slug,p);return {ok:true,matches,digest,truncated,editedOnly,asvMissing};}catch(e){return {ok:false,error:e instanceof Error?e.message:'Preview unavailable'};}
}
export async function commitManuscriptReplacement(slug:string,p:ReplaceRequest,digest:string,selected:string[],name:string|null=null,metadata?:NamedTranslationMetadata){
 let uncertain=false;
 try {
  const cleanName=p?.editionId===null&&typeof name==='string'?normalizeNamedTranslation(name):null;
  const cleanMetadata=metadata===undefined?undefined:parseNamedTranslationMetadata(metadata?.abbreviation,metadata?.editionYear);
  if(metadata!==undefined&&(!metadata||!cleanMetadata||p?.editionId!==null||metadata.abbreviation!==cleanMetadata.abbreviation||metadata.editionYear!==cleanMetadata.editionYear))throw Error('Enter valid edition details.');
  if(p?.editionId===null?!cleanName:name!==null)throw Error('Name the new translation.');
  if(!Array.isArray(selected)||!selected.length||selected.length>MAX_MATCHES||new Set(selected).size!==selected.length||selected.some(s=>typeof s!=='string'||! /^[0-9a-f]{64}$/.test(s)))throw Error('Select reviewed matches');
  const current=await makePreview(slug,p);
  if(cleanMetadata&&!current.metadataAvailable)throw Error("Edition details are unavailable. Reload and try again.");
  if(current.truncated||digest!==current.digest||selected.some(id=>!current.located.has(id)))throw Error('Preview changed or incomplete. Preview again; no text was replaced.');
  const groups=new Map<string,{row:StoredReplaceRow;matches:LocatedMatch[]}>();
  for(const id of selected){const {row,match}=current.located.get(id)!;const k=`${row.kind}:${row.id}`;const group=groups.get(k)??{row,matches:[]};group.matches.push(match);groups.set(k,group);}
  const changes=[...groups.values()].map(({row,matches})=>({kind:row.kind,id:row.id,before:row.record,after:replaceRow(row,matches)}));
  if(groups.size>MAX_RECORDS||Buffer.byteLength(JSON.stringify(changes),'utf8')>7_500_000)throw Error('Too much text selected. Select fewer matches and try again.');
  uncertain=true; // The request may commit even when the response is lost.
  const {data,error}=await current.supabase.rpc(cleanMetadata?'manuscript_replace_commit_named_v3':'manuscript_replace_commit_v2',{...(cleanMetadata?{p_abbreviation:cleanMetadata.abbreviation,p_edition_year:cleanMetadata.editionYear}:{}),p_project:current.project.id,p_work:p.workId,p_edition:p.editionId,p_revision:p.revision,p_base:p.baseEdition,p_kind:p.scope,p_book:p.bookId,p_name:cleanName,p_changes:changes});
  if(error&&/^(?:22023|42501|40001|40P01|P0001|23[0-9A-Z]{3})$/.test(error.code??'')){uncertain=false;throw Error('A record changed or replacement was rejected. No text was replaced.');}
  if(error||!data||!uuid(data.batch)||!positive(data.editionId))throw Error('Could not confirm replacement. Reload and check the recent replacement before retrying.');
  revalidatePath(`/projects/${slug}`,'layout');return {ok:true as const,batch:data.batch as string,editionId:data.editionId as number,count:selected.length};
 }catch(e){return {ok:false as const,uncertain,error:uncertain?'Could not confirm replacement. Reload and check the recent replacement before retrying.':e instanceof Error?e.message:'Replacement unavailable'};}
}
export async function undoManuscriptReplacement(slug:string,p:ReplaceReceiptRequest,batch:string){
 let uncertain=false;
 try{if(!p||!positive(p.workId)||!positive(p.editionId)||!uuid(batch))throw Error('Undo unavailable');const {supabase,project}=await context(slug);
  uncertain=true;
  const {data,error}=await supabase.rpc('manuscript_replace_undo_v2',{p_project:project.id,p_work:p.workId,p_edition:p.editionId,p_batch:batch});
  if(error&&/^(?:22023|42501|40001|40P01|P0001|23[0-9A-Z]{3})$/.test(error.code??'')){uncertain=false;throw Error('Undo could not complete because a record changed or access ended. No text was restored.');}
  if(error||data!==true)throw Error('Could not confirm Undo. Reload and check the recent replacement before retrying.');revalidatePath(`/projects/${slug}`,'layout');return {ok:true as const};
 }catch(e){return {ok:false as const,uncertain,error:uncertain?'Could not confirm Undo. Reload and check the recent replacement before retrying.':e instanceof Error?e.message:'Undo unavailable'};}
}
