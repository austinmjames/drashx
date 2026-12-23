import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
const [owner,member,outsider]=Array.from({length:3},(_,i)=>"23300000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column if not exists email text unique, add column if not exists email_confirmed_at timestamptz, add column if not exists banned_until timestamptz");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 const token=async(text)=>(await q("select private.manuscript_word_tokens($1) token",[text])).map(r=>r.token);
 assert.deepEqual(await token("Hello, world! בְּרֵאשִׁית בָּרָא Ἐν ἀρχῇ بِسْمِ اللهِ {{fn:1}} {2}"),["hello","world","בְּרֵאשִׁית","בָּרָא","ἐν","ἀρχῇ","بِسْمِ","اللهِ"]);
 assert.deepEqual(await token("an author's text; 12"),["an","author's","text","12"]);
 assert.equal(Number((await first("select private.translation_changed_words('God created the sky','God created the heavens') n")).n),1);
 assert.equal(Number((await first("select private.translation_changed_words('THE GOD','God the') n")).n),0);
 assert.equal((await first("select private.translation_changed_words('A new verse',null) n")).n,null);
 console.log("Token and translation-delta tests PASS");
 for(const id of [owner,member,outsider])await q("insert into auth.users(id,email) values($1,$2)",[id,id+"@example.invalid"]);
 const proj=(await first("insert into public.projects(slug,title,owner_id) values('word-fixture','Word fixture',$1) returning id",[owner])).id;
 const other=(await first("insert into public.projects(slug,title,owner_id) values('other-words','Other words',$1) returning id",[outsider])).id;
 await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'editor')",[proj,member]);
 const book=await first("select id from public.books where slug='genesis'");
 const chapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]);
 const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית ברא אלהים') returning id",[chapter.id]);
 const verse2=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,2,'Gen.1.2','והארץ היתה') returning id",[chapter.id]);
 const trans=await first("select id from public.translations where slug='jps-1917'");
 await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,'God created the heavens')",[verse.id,trans.id]);
 const doc={type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Two "},{type:"text",text:"wor"},{type:"text",text:"ds"},{type:"articleReference",attrs:{label:"Do not count generated labels"}},{type:"text",text:" {{fn:1}}"}]}]};
 const c=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body,body_doc) values($1,$2,$3,0,'note','Intro','Incorrect denormalized body',$4) returning id",[proj,verse.id,owner,JSON.stringify(doc)]);
 await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,1,'note',null,'Other project content')",[other,verse.id,outsider]);
 await q("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Discussion does not count')",[c.id,member]);
 await actor(member,()=>q("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','My article','One two three')",[proj]));
 await q("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Old','text')",[proj]);
 await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited) values($1,$2,'God created the sky',$3,$4,true),($1,$5,'Unknown source words',null,$4,true)",[proj,verse.id,trans.id,owner,verse2.id]);
 const read=id=>actor(id,async()=> (await first("select public.project_member_word_contributions($1) data",[proj])).data);
 assert.equal(await read(owner),null);
 await q("update private.project_word_contribution_controls set enabled=true");
 const authorIdentityPackaged=(await first("select exists(select 1 from information_schema.columns where table_schema='public' and table_name='chapter_intro_articles' and column_name='credit_author_id') present")).present;
 const before=await read(owner);
 // Once real creator tracking is installed, the known new article is attributed automatically; legacy stays unknown.
 assert.deepEqual(before.unassigned,{commentary:0,articles:authorIdentityPackaged?2:7,translations:0});
 assert.equal(before.members.find(x=>x.user_id===member).articles,authorIdentityPackaged?5:0);
 assert.equal(before.unmeasured_translations,1);
 const countRow=await actor(member,async()=> (await first("select public.project_member_contributions($1) data",[proj])).data);
 assert.equal(countRow.members.find(x=>x.user_id===member).replies,1);assert.equal(countRow.totals.translations,2);
 // Only a future *recorded* article author can earn article words. These
 // test-only columns/tables simulate optional later schema, not a deploy.
 if(!authorIdentityPackaged){await q("alter table public.chapter_intro_articles add column credit_author_id uuid");
 await q("update public.chapter_intro_articles set credit_author_id=$1 where project_id=$2 and title='My article'",[member,proj]);}
 const sectionTable=(await first("select to_regclass('private.project_section_translations') is not null present")).present;
 if(sectionTable){
  const source=await first("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('word-fixture-section','Synthetic work','ar','rtl','public-domain','https://example.invalid','Synthetic',23301) returning id");
  const section=await first("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','first','First',1) returning id",[source.id]);
  await q("insert into private.project_section_translations(project_id,section_id,language_code,body,updated_by,revision) values($1,$2,'en','Unmeasured section translation',$3,1)",[proj,section.id,member]);
 }else{
  await q("create table private.project_section_translations(project_id bigint not null,updated_by uuid)");
  await q("insert into private.project_section_translations(project_id,updated_by) values($1,$2)",[proj,member]);
 }
 const stats=await read(owner);
 assert.deepEqual(stats.totals,{commentary:3,articles:7,translations:1});
 assert.deepEqual(stats.unassigned,{commentary:0,articles:2,translations:0});
 assert.deepEqual(stats.other,{commentary:0,articles:0,translations:0});
 assert.equal(stats.unmeasured_translations,2);
 assert.deepEqual(stats.members.find(x=>x.user_id===owner),{user_id:owner,commentary:3,articles:0,translations:1});
 assert.deepEqual(stats.members.find(x=>x.user_id===member),{user_id:member,commentary:0,articles:5,translations:0});
 assert.equal(await read(outsider),null);await assert.rejects(read(null),{code:"42501"});
 await assert.rejects(actor(member,()=>q("select private.manuscript_word_tokens('secret')")),{code:"42501"});
 await q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2)",[owner,member]);
 const blocked=await read(owner);assert.equal(blocked.members.length,1);assert.equal(blocked.other.articles,5);assert.equal(blocked.totals.articles,7);
 await q("delete from private.user_blocks where blocker_id=$1 and blocked_id=$2",[owner,member]);
 await q("delete from public.project_members where project_id=$1 and user_id=$2",[proj,member]);
 assert.equal(await read(member),null);assert.equal((await read(owner)).other.articles,5);
 await q("update public.project_verse_translations set is_edited=false where project_id=$1 and verse_id=$2",[proj,verse.id]);
 await q("delete from public.commentaries where id=$1",[c.id]);
 const reduced=await read(owner);assert.equal(reduced.totals.commentary,0);assert.equal(reduced.totals.translations,0);
 // Legacy ASV editor records can retain the standard base ID. It is not a
 // reliable ASV source; do not attribute unchanged edition text as added words.
 await q("insert into public.project_translation_settings(project_id,edition) values($1,'asv-1901') on conflict(project_id) do update set edition='asv-1901'",[other]);
 await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition) values($1,$2,'Legacy ASV source text',$3,$4,true,'asv-1901')",[other,verse.id,trans.id,outsider]);
 const asv=await actor(outsider,async()=> (await first("select public.project_member_word_contributions($1) data",[other])).data);
 assert.equal(asv.totals.translations,0);assert.equal(asv.unmeasured_translations,1);
 await q("update auth.users set banned_until=now()+interval '1 day' where id=$1",[owner]);assert.equal(await read(owner),null);
 console.log("Project word shares: current manuscript, generated labels, unknown authors, distinct translations, source exclusion, project/blocked/revoked/suspended scope and deletion/reset PASS");
}finally{await db.close();}
