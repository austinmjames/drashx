import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {OfflineChapter} from "./offline-edit-chapter";
import {validOfflineTarget,type OfflineTarget,type OutboxScope} from "./offline-edit-outbox";
import {decodeOfflineSnapshot,offlineSnapshotArgs,type OfflineSnapshot} from "./offline-edit-rpc";
import {readNamedProjectTranslations} from "./named-project-translations-server";
import {loadToolChapter} from "./project-tools-server";

type Snapshot={snapshot:OfflineSnapshot}|{denied:true}|{failed:true};
/** The database decides whether this edit may be made here, and issues the version it starts from. */
export async function readOfflineSnapshot(db:SupabaseClient,scope:OutboxScope,target:OfflineTarget):Promise<Snapshot>{
 const args=validOfflineTarget(target)?offlineSnapshotArgs(scope,target):null;if(!args)return {failed:true};
 const {data,error}=await db.rpc("offline_edit_snapshot",args);
 if(error)return error.code==="42501"?{denied:true}:{failed:true};
 const snapshot=decodeOfflineSnapshot(data,target);
 return snapshot?{snapshot}:{denied:true};
}
/** Null when it could not be read; "denied" when offline edits are not allowed in this project. */
export async function readOfflineChapter(db:SupabaseClient,scope:OutboxScope,bookSlug:string,number:number):Promise<OfflineChapter|"denied"|null>{
 const {data:book}=await db.from("books").select("id,slug,title,work_id,works!inner(slug,language_code)").eq("slug",bookSlug).maybeSingle();
 const work=book?.works as unknown as {slug:string;language_code:string}|undefined;
 if(!book||!work||!["tanakh","nt"].includes(work.slug))return null;
 const chapter=await loadToolChapter(db,scope.projectId,{id:book.id,slug:book.slug,language:work.language_code},number,false).catch(()=>null);
 const verses=chapter?.verses.filter(verse=>/^\d+$/.test(verse.label)&&verse.label!=="0")??[];if(!verses.length)return null;
 const first=await readOfflineSnapshot(db,scope,{kind:"commentary",verseId:verses[0].id,entryId:null,editionId:null,draftId:crypto.randomUUID()});
 const [notes,named]=await Promise.all([
  db.from("commentaries").select("id,verse_id").eq("project_id",scope.projectId).eq("author_id",scope.accountId).in("verse_id",verses.map(verse=>verse.id)).order("sort_order").order("id").limit(200),
  readNamedProjectTranslations(db,scope.projectId,book.work_id),
 ]);
 if(notes.error)return null;
 const edition=named.state==="ready"&&named.editable&&named.items[0]?.baseEdition==="standard"&&named.items[0].consistent?named.items[0].editionId:null;
 const target=(part:Partial<OfflineTarget>&Pick<OfflineTarget,"kind"|"verseId">):OfflineTarget=>({entryId:null,editionId:null,draftId:null,...part});
 const wanted=[...("denied" in first?[]:verses.slice(1).map(verse=>target({kind:"commentary",verseId:verse.id,draftId:crypto.randomUUID()}))),
  ...notes.data.map(note=>target({kind:"commentary",verseId:note.verse_id,entryId:note.id})),
  ...(edition?verses.filter(verse=>verse.edited).map(verse=>target({kind:"translation",verseId:verse.id,editionId:edition})):[])];
 const found:Snapshot[]=[];
 for(let at=0;at<wanted.length;at+=10)found.push(...await Promise.all(wanted.slice(at,at+10).map(item=>readOfflineSnapshot(db,scope,item))));
 if("failed" in first||found.some(item=>"failed" in item))return null;
 const snapshots=[first,...found].flatMap(item=>"snapshot" in item?[item.snapshot]:[]);
 if(!snapshots.length)return "denied";
 return {place:`${book.title} ${number}`,verses:verses.map(({id,label,original,translation})=>({id,label,original,english:translation})),snapshots,
  held:notes.data.length-snapshots.filter(item=>item.target.entryId!==null).length};
}
/** Where waiting edits belong, for a device that only kept verse numbers. */
export async function readOfflinePlaces(db:SupabaseClient,ids:readonly number[]):Promise<Record<string,string>>{
 if(!ids.length)return {};
 const {data}=await db.from("verses").select("id,number,suffix,chapters!inner(number,books!inner(title))").in("id",ids);
 return Object.fromEntries(((data??[]) as unknown as {id:number;number:number;suffix:string;chapters:{number:number;books:{title:string}}}[]).map(row=>[row.id,`${row.chapters.books.title} ${row.chapters.number}:${row.number}${row.suffix}`]));
}
