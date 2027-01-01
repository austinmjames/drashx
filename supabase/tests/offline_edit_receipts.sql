-- Disposable synthetic fixture only; all writes rolled back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,
 add column if not exists raw_app_meta_data jsonb default '{}'::jsonb,add column if not exists is_anonymous boolean default false;
create function pg_temp.ou(n int) returns uuid language sql immutable as $$select ('27200000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid$$;
create function pg_temp.oa(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.ou(n)::text,true)$$;
create function pg_temp.ok(v boolean,msg text) returns void language plpgsql as $$begin if not coalesce(v,false) then raise exception 'Failure %',msg;end if;end$$;
create function pg_temp.no(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'Wrong error % % %',wanted,sqlstate,sqlerrm;end if;return;end;raise exception 'Allowed %',command;end$$;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,is_anonymous)
 select pg_temp.ou(n),'offline-'||n||'@example.invalid',case when n=4 then null else now() end,
 case when n in (1,2,4,5,6) then jsonb_build_object('drashx_author_pro_until',to_char((now()+interval '30 days') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')) else '{}'::jsonb end,n=6
 from generate_series(1,6)n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.ou(n),d.slug,d.version from generate_series(1,6)n cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into public.projects(slug,title,owner_id) values('offline-receipt-fixture','Offline QA',pg_temp.ou(1)),('offline-receipt-other','Other QA',pg_temp.ou(1));
insert into public.project_members(project_id,user_id,role,access_level,permissions)
 select p.id,pg_temp.ou(n),'editor','full_editor','{}'::text[] from public.projects p cross join generate_series(2,4)n where p.slug='offline-receipt-fixture';
insert into public.project_members(project_id,user_id,role,access_level,permissions)
 select id,pg_temp.ou(6),'viewer','read_only','{}'::text[] from public.projects where slug='offline-receipt-fixture';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='genesis' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,'Gen.1.'||n,'א' from generate_series(1,3)n cross join public.chapters c join public.books b on b.id=c.book_id where b.slug='genesis' and c.number=1 on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'Original fixture' from public.verses v cross join public.translations t where v.osis_id='Gen.1.1' and t.slug='jps-1917' on conflict do nothing;
select set_config('off.p',(select id::text from public.projects where slug='offline-receipt-fixture'),true),
 set_config('off.other',(select id::text from public.projects where slug='offline-receipt-other'),true),
 set_config('off.v',(select id::text from public.verses where osis_id='Gen.1.1'),true);
create function pg_temp.p() returns bigint language sql stable as $$select current_setting('off.p')::bigint$$;
create function pg_temp.v() returns bigint language sql stable as $$select current_setting('off.v')::bigint$$;
create function pg_temp.cb(body text,notes jsonb default '[]') returns text language sql immutable as $$select jsonb_build_object('body',body,'style','note','title','Offline test','end',null,'notes',notes)::text$$;
create function pg_temp.cs(entry bigint,draft uuid) returns jsonb language sql as $$select public.offline_edit_snapshot(pg_temp.p(),'commentary',pg_temp.v(),entry,null,draft)$$;
create function pg_temp.ca(op int,entry bigint,draft uuid,base text,payload text) returns jsonb language sql as $$select public.apply_offline_edit(pg_temp.p(),pg_temp.ou(op),'commentary',pg_temp.v(),entry,null,draft,base,payload)$$;
create function pg_temp.target(entry bigint,draft uuid) returns jsonb language sql as $$select jsonb_build_object('kind','commentary','verseId',pg_temp.v(),'entryId',entry,'editionId',null,'draftId',draft)$$;
create function pg_temp.batch(targets jsonb) returns jsonb language sql as $$select public.offline_edit_snapshots(pg_temp.p(),targets)$$;

set local role anon;
select pg_temp.no('select public.offline_edit_snapshot(1,''commentary'',1,null,null,pg_temp.ou(10))','42501');
select pg_temp.no('select * from private.offline_edit_receipts','42501');
select pg_temp.no('select pg_temp.batch(jsonb_build_array(pg_temp.target(null,pg_temp.ou(10))))','42501');
reset role;
set local role authenticated;select pg_temp.oa(1);
select pg_temp.no('select pg_temp.cs(null,pg_temp.ou(10))','42501');
select pg_temp.ok(pg_temp.batch(jsonb_build_array(pg_temp.target(null,pg_temp.ou(10))))=jsonb_build_array(jsonb_build_object('denied',true)),'disabled batch denies without source');
reset role;
update private.offline_edit_controls set enabled=true;
update private.project_tool_controls set enabled=true;
update private.named_translation_controls set enabled=true;
set local role authenticated;
do $$begin for n in 3..6 loop perform pg_temp.oa(n);perform pg_temp.no('select pg_temp.cs(null,pg_temp.ou(10))','42501');end loop;end$$;
select pg_temp.oa(1);
select pg_temp.ok(pg_temp.batch(jsonb_build_array(pg_temp.target(null,pg_temp.ou(10)),pg_temp.target(null,pg_temp.ou(11))))=jsonb_build_array(pg_temp.cs(null,pg_temp.ou(10)),pg_temp.cs(null,pg_temp.ou(11))),'ordered batch exactly matches existing single snapshots');
select pg_temp.no('select pg_temp.batch(''[]''::jsonb)','22023');
select pg_temp.no('select pg_temp.batch(''[{}]''::jsonb)','22023');
select pg_temp.no('select pg_temp.batch((select jsonb_agg(pg_temp.target(null,pg_temp.ou(10))) from generate_series(1,11)))','22023');
select pg_temp.ok(not has_function_privilege('anon','public.offline_edit_snapshots(bigint,jsonb)','EXECUTE') and not has_function_privilege('service_role','public.offline_edit_snapshots(bigint,jsonb)','EXECUTE'),'batch only authenticated');
select pg_temp.no('select * from private.offline_edit_receipts','42501');
select pg_temp.no('select private.offline_edit_allowed(pg_temp.p())','42501');
select pg_temp.no('select public.offline_edit_snapshot(pg_temp.p(),''commentary'',pg_temp.v(),null,null,null)','22023');
do $$declare snap jsonb; result jsonb; payload text:=pg_temp.cb(E'בְּרֵאשִׁית {{fn:1}}\nλόγος','[{"sort_order":1,"body":"Fixture note"}]');entry bigint; old_base text;
begin
 snap:=pg_temp.cs(null,pg_temp.ou(10));old_base:=snap->>'baseRevision';
 perform pg_temp.ok(snap->'content'='null'::jsonb and old_base~'^sha256:[a-f0-9]{64}$','new snapshot');
 perform pg_temp.no(format('select pg_temp.ca(20,null,pg_temp.ou(10),%L,%L)',old_base,pg_temp.cb('Bad {{fn:2}}')),'22023');
 result:=pg_temp.ca(20,null,pg_temp.ou(10),old_base,payload);
 entry:=(result->>'resultEntryId')::bigint;
 perform pg_temp.ok(result->>'status'='applied' and entry>0 and result->>'payloadDigest'='sha256:'||encode(sha256(convert_to(payload,'UTF8')),'hex'),'new committed receipt');
 perform pg_temp.ok(pg_temp.ca(20,null,pg_temp.ou(10),old_base,payload)=result,'exact retry');
 perform pg_temp.no(format('select pg_temp.ca(20,null,pg_temp.ou(10),%L,%L)',old_base,pg_temp.cb('Changed')),'40001');
 perform pg_temp.no(format('select pg_temp.ca(21,null,pg_temp.ou(10),%L,%L)',old_base,payload),'40001');
 perform pg_temp.ok((select body from public.commentaries where id=entry)=E'בְּרֵאשִׁית {{fn:1}}\nλόγος','Unicode exact');
 perform pg_temp.ok((select count(*) from public.commentary_footnotes where commentary_id=entry)=1,'footnote preserved');
 perform pg_temp.ok(pg_temp.cs(entry,null)->>'baseRevision'=result->>'newRevision','result matches snapshot');
 perform set_config('off.entry',entry::text,true);perform set_config('off.base',result->>'newRevision',true);perform set_config('off.initial',old_base,true);
 -- Independent second new draft on the same verse.
 snap:=pg_temp.cs(null,pg_temp.ou(11));result:=pg_temp.ca(22,null,pg_temp.ou(11),snap->>'baseRevision',pg_temp.cb('Second note'));
 perform pg_temp.ok(result->>'status'='applied' and (result->>'resultEntryId')::bigint<>entry,'second draft distinct');
end$$;
-- Changed footnote alone must conflict, leaving actual new text and footnote untouched.
update public.commentary_footnotes set body='Other device changed footnote' where commentary_id=current_setting('off.entry')::bigint;
do $$declare e bigint:=current_setting('off.entry')::bigint; prior text:=current_setting('off.base'); r jsonb; clean text;begin
 r:=pg_temp.ca(23,e,null,prior,pg_temp.cb('Stale edit'));
 perform pg_temp.ok(r->>'status'='conflict','footnote-only conflict');
 perform pg_temp.ok((select body from public.commentary_footnotes where commentary_id=e)='Other device changed footnote','no overwrite');
 clean:=pg_temp.cs(e,null)->>'baseRevision';
 r:=pg_temp.ca(24,e,null,clean,pg_temp.cb('Human-reviewed wording'));
 perform pg_temp.ok(r->>'status'='applied' and (r->>'resultEntryId')::bigint=e,'exact reviewed update');
 perform pg_temp.ok((select body from public.commentaries where id=e)='Human-reviewed wording' and not exists(select 1 from public.commentary_footnotes where commentary_id=e),'explicit full footnote replacement');
 perform pg_temp.ok(pg_temp.ca(24,e,null,clean,pg_temp.cb('Human-reviewed wording'))=r,'update retry');
end$$;
-- No admin edits other people's work offline; eligible editor can add own.
select pg_temp.oa(2);
select pg_temp.no('select pg_temp.cs(current_setting(''off.entry'')::bigint,null)','42501');
select pg_temp.ok(pg_temp.batch(jsonb_build_array(pg_temp.target(current_setting('off.entry')::bigint,null),pg_temp.target(null,pg_temp.ou(12))))=jsonb_build_array(jsonb_build_object('denied',true),pg_temp.cs(null,pg_temp.ou(12))),'mixed foreign own batch preserves denial and exact eligible revision');

do $$declare s jsonb:=pg_temp.cs(null,pg_temp.ou(12)); r jsonb;begin
 r:=pg_temp.ca(25,null,pg_temp.ou(12),s->>'baseRevision',pg_temp.cb('Collaborator note'));
 perform pg_temp.ok(r->>'status'='applied','eligible editor adds own');
 perform set_config('off.editor_entry',r->>'resultEntryId',true);perform set_config('off.editor_base',r->>'newRevision',true);
end$$;
reset role;
select pg_temp.ok(exists(select 1 from private.project_revisions where project_id=pg_temp.p() and kind='commentary' and entity_id=current_setting('off.entry')::bigint and content->'notes'->0->>'body'='Other device changed footnote'),'exact previous notes in history');
-- Seed exact existing named translation with normal standard provenance.
insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
 select pg_temp.p(),pg_temp.v(),'Existing translation',id,pg_temp.ou(1),true,'standard' from public.translations where slug='jps-1917';
insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition)
 select pg_temp.p(),id,'Offline DXT fixture','standard' from public.works where slug='tanakh';
select set_config('off.edition',(select id::text from private.project_named_translation_editions where project_id=pg_temp.p()),true);
set local role authenticated;select pg_temp.oa(1);
do $$declare ed bigint:=current_setting('off.edition')::bigint;s jsonb;r jsonb;payload text:=jsonb_build_object('body','Translation changed {{fn:1}}','notes','[{"sort_order":1,"body":"Translation note"}]'::jsonb)::text;
begin
 s:=public.offline_edit_snapshot(pg_temp.p(),'translation',pg_temp.v(),null,ed,null);
 perform pg_temp.ok(s->'content'->>'body'='Existing translation','translation snapshot');
 r:=public.apply_offline_edit(pg_temp.p(),pg_temp.ou(30),'translation',pg_temp.v(),null,ed,null,s->>'baseRevision',payload);
 perform pg_temp.ok(r->>'status'='applied' and r->'resultEntryId'='null'::jsonb,'translation applied');
 perform pg_temp.ok(public.apply_offline_edit(pg_temp.p(),pg_temp.ou(30),'translation',pg_temp.v(),null,ed,null,s->>'baseRevision',payload)=r,'translation exact retry');
 perform pg_temp.ok((select body from public.project_verse_translations where project_id=pg_temp.p() and verse_id=pg_temp.v())='Translation changed {{fn:1}}','translation exact');
 perform pg_temp.ok((select body from public.project_verse_translation_footnotes where project_id=pg_temp.p() and verse_id=pg_temp.v())='Translation note','translation footnote');
 perform set_config('off.translation_base',r->>'newRevision',true);
 perform pg_temp.no(format('select public.offline_edit_snapshot(pg_temp.p(),''translation'',pg_temp.v(),null,%s,null)',ed+999),'42501');
end$$;
reset role;
-- Family and actual source version changes invalidate a prior offline snapshot.
insert into private.project_translation_families(project_id,display_name) values(pg_temp.p(),'Synthetic family');
insert into private.project_translation_family_members(project_id,edition_id,family_id)
 select pg_temp.p(),current_setting('off.edition')::bigint,id from private.project_translation_families where project_id=pg_temp.p();
set local role authenticated;select pg_temp.oa(1);
do $$declare ed bigint:=current_setting('off.edition')::bigint; r jsonb;begin
 r:=public.apply_offline_edit(pg_temp.p(),pg_temp.ou(31),'translation',pg_temp.v(),null,ed,null,current_setting('off.translation_base'),jsonb_build_object('body','Family stale','notes','[]'::jsonb)::text);
 perform pg_temp.ok(r->>'status'='conflict','family changed');
 perform set_config('off.new_translation_base',public.offline_edit_snapshot(pg_temp.p(),'translation',pg_temp.v(),null,ed,null)->>'baseRevision',true);
end$$;
reset role;
update public.verse_translations set body='Source revised during offline session' where verse_id=pg_temp.v() and translation_id=(select id from public.translations where slug='jps-1917');
set local role authenticated;select pg_temp.oa(1);
do $$declare ed bigint:=current_setting('off.edition')::bigint; r jsonb;begin
 r:=public.apply_offline_edit(pg_temp.p(),pg_temp.ou(32),'translation',pg_temp.v(),null,ed,null,current_setting('off.new_translation_base'),jsonb_build_object('body','Source stale','notes','[]'::jsonb)::text);
 perform pg_temp.ok(r->>'status'='conflict' and (select body from public.project_verse_translations where project_id=pg_temp.p() and verse_id=pg_temp.v())='Translation changed {{fn:1}}','source changed, user wording intact');
end$$;
reset role;
-- Source rights off, Pro lost, publication, membership removal, richer text.
update private.editable_translations set enabled=false where work_slug='tanakh';
set local role authenticated;select pg_temp.oa(1);
select pg_temp.no('select public.offline_edit_snapshot(pg_temp.p(),''translation'',pg_temp.v(),null,current_setting(''off.edition'')::bigint,null)','42501');
reset role;update private.editable_translations set enabled=true where work_slug='tanakh';
update auth.users set raw_app_meta_data='{}' where id=pg_temp.ou(1);
set local role authenticated;select pg_temp.oa(1);
select pg_temp.no('select pg_temp.cs(current_setting(''off.entry'')::bigint,null)','42501');
reset role;update auth.users set raw_app_meta_data=jsonb_build_object('drashx_author_pro_until',to_char((now()+interval '30 days') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')) where id=pg_temp.ou(1);
insert into private.project_publications(project_id,published,title,consented_by,consented_at) values(pg_temp.p(),true,'Fixture',pg_temp.ou(1),now());
set local role authenticated;select pg_temp.oa(1);
select pg_temp.no('select pg_temp.cs(current_setting(''off.entry'')::bigint,null)','42501');
reset role;delete from private.project_publications where project_id=pg_temp.p();
update public.commentaries set body_doc='{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Human-reviewed wording","marks":[{"type":"bold"}]}]}]}'::jsonb where id=current_setting('off.entry')::bigint;
set local role authenticated;select pg_temp.oa(1);
select pg_temp.no('select pg_temp.cs(current_setting(''off.entry'')::bigint,null)','42501');
reset role;
update public.project_members set role='viewer',access_level='read_only',permissions='{}' where project_id=pg_temp.p() and user_id=pg_temp.ou(2);
set local role authenticated;select pg_temp.oa(2);
select pg_temp.no('select pg_temp.cs(current_setting(''off.editor_entry'')::bigint,null)','42501');
reset role;
delete from public.project_members where project_id=pg_temp.p() and user_id=pg_temp.ou(2);
set local role authenticated;select pg_temp.oa(2);
select pg_temp.no('select pg_temp.cs(current_setting(''off.editor_entry'')::bigint,null)','42501');
select pg_temp.no('select pg_temp.ca(26,current_setting(''off.editor_entry'')::bigint,null,current_setting(''off.editor_base''),pg_temp.cb(''Revoked''))','42501');
reset role;
-- A rich volume of plain source footnotes is never partly returned in a batch.
with c as (
 insert into public.commentaries(project_id,verse_id,author_id,kind,title,body,sort_order)
 values(pg_temp.p(),pg_temp.v(),pg_temp.ou(1),'lemma','Large online-only fixture','Body',100) returning id
)
select set_config('off.large',id::text,true) from c;
insert into public.commentary_footnotes(commentary_id,sort_order,body)
 select current_setting('off.large')::bigint,n,repeat('x',7000) from generate_series(1,75)n;
set local role authenticated;select pg_temp.oa(1);
select pg_temp.ok(octet_length(pg_temp.cs(current_setting('off.large')::bigint,null)::text)>500000,'large source fixture really exceeds response limit');
select pg_temp.ok(pg_temp.batch(jsonb_build_array(pg_temp.target(current_setting('off.large')::bigint,null)))=jsonb_build_array(jsonb_build_object('denied',true)),'oversized snapshot returns only denial, never truncated text');
reset role;
select pg_temp.ok((select count(*) from private.offline_edit_receipts where project_id=pg_temp.p())=5,'only committed operations receive records');
select pg_temp.ok(not exists(select 1 from private.offline_edit_receipts where project_id=pg_temp.p() and to_jsonb(offline_edit_receipts)::text like '%Human-reviewed wording%'),'no raw payload in receipts');
set local role service_role;
select pg_temp.no('select * from private.offline_edit_receipts','42501');
select pg_temp.no('select public.offline_edit_snapshot(1,''commentary'',1,null,null,pg_temp.ou(10))','42501');
reset role;
rollback;
