-- AUS-276 synthetic short-lived grant hashes only; never issues real tokens.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists is_anonymous boolean default false;
create function pg_temp.mu(n int) returns uuid language sql immutable as $$select ('27600000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid$$;
create function pg_temp.ma(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.mu(n)::text,true)$$;
create function pg_temp.mok(v boolean,msg text) returns void language plpgsql as $$begin if not coalesce(v,false) then raise exception 'Failure: %',msg;end if;end$$;
create function pg_temp.mno(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'Wrong error % % %',wanted,sqlstate,sqlerrm;end if;return;end;raise exception 'Allowed %',command;end$$;
create function pg_temp.token(n int) returns text language sql immutable as $$select 'sha256:'||lpad(to_hex(n),64,'0')$$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
 select pg_temp.mu(n),'mcp-fixture-'||n||'@example.invalid',case when n=5 then null else now() end,n=6 from generate_series(1,6)n;
insert into public.legal_acceptances(user_id,slug,version)
 select pg_temp.mu(n),d.slug,d.version from generate_series(1,6)n cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into public.projects(slug,title,owner_id) values('mcp-private-fixture','MCP private QA',pg_temp.mu(1)),('mcp-private-other','Other private QA',pg_temp.mu(1));
insert into public.project_members(project_id,user_id,role,access_level,permissions)
 select p.id,pg_temp.mu(2),'editor','full_editor','{}'::text[] from public.projects p where p.slug='mcp-private-fixture';
insert into public.project_members(project_id,user_id,role,access_level,permissions)
 select p.id,pg_temp.mu(n),'viewer','read_only','{}'::text[] from public.projects p cross join generate_series(3,6)n where p.slug='mcp-private-fixture' and n<>4;
insert into public.chapters(book_id,number) select id,1 from public.books where slug='genesis' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.1.1','בְּרֵאשִׁית' from public.chapters c join public.books b on b.id=c.book_id where b.slug='genesis' and c.number=1 on conflict do nothing;
select set_config('mcp.p',(select id::text from public.projects where slug='mcp-private-fixture'),true),
 set_config('mcp.other',(select id::text from public.projects where slug='mcp-private-other'),true),
 set_config('mcp.hash',(select 'sha256:'||encode(sha256(convert_to(original_text,'UTF8')),'hex') from public.verses where osis_id='Gen.1.1'),true);
create function pg_temp.p() returns bigint language sql stable as $$select current_setting('mcp.p')::bigint$$;
create function pg_temp.store(token int,req int,kind text default 'commentary',body text default 'Unverified fixture') returns jsonb language sql as $$
 select public.mcp_store_draft(pg_temp.token(token),pg_temp.p(),pg_temp.mu(req),kind,'Gen.1.1',current_setting('mcp.hash'),'',body)
$$;
insert into private.mcp_clients(id,display_label,redirect_uris,can_read,can_commentary,can_translation,enabled) values
 (pg_temp.mu(101),'Synthetic Client A',array['https://a.example.invalid/callback'],true,true,true,true),
 (pg_temp.mu(102),'Synthetic Client B',array['https://b.example.invalid/callback'],true,true,true,true);
-- Same actor + different registered client, separate authorized editor, viewer,
-- outsider, unconfirmed, anonymous and read-only public-source grant.
insert into private.mcp_grants(id,actor_id,project_id,client_id,client_policy_version,client_label,can_read,can_commentary,can_translation,expires_at)
 values
 (pg_temp.mu(11),pg_temp.mu(1),pg_temp.p(),pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,true,true,now()+interval '1 day'),
 (pg_temp.mu(12),pg_temp.mu(1),pg_temp.p(),pg_temp.mu(102),(select policy_version from private.mcp_clients where id=pg_temp.mu(102)),'Synthetic Client B',true,true,true,now()+interval '1 day'),
 (pg_temp.mu(13),pg_temp.mu(2),pg_temp.p(),pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,true,false,now()+interval '1 day'),
 (pg_temp.mu(14),pg_temp.mu(3),pg_temp.p(),pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,true,true,now()+interval '1 day'),
 (pg_temp.mu(15),pg_temp.mu(4),pg_temp.p(),pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,true,true,now()+interval '1 day'),
 (pg_temp.mu(16),pg_temp.mu(5),pg_temp.p(),pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,true,true,now()+interval '1 day'),
 (pg_temp.mu(17),pg_temp.mu(6),pg_temp.p(),pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,true,true,now()+interval '1 day'),
 (pg_temp.mu(18),pg_temp.mu(1),null,pg_temp.mu(101),(select policy_version from private.mcp_clients where id=pg_temp.mu(101)),'Synthetic Client A',true,false,false,now()+interval '1 day');
insert into private.mcp_resource_tokens(token_hash,grant_id,can_read,can_commentary,can_translation,expires_at)
 select pg_temp.token(n),g.id,g.can_read,g.can_commentary,g.can_translation,now()+interval '10 minutes' from generate_series(1,8)n join private.mcp_grants g on g.id=pg_temp.mu(n+10);
insert into private.mcp_resource_tokens(token_hash,grant_id,can_read,issued_at,expires_at) values(pg_temp.token(9),pg_temp.mu(11),true,now()-interval '10 minutes',now()-interval '1 minute');
set local role anon;
select pg_temp.mno('select public.mcp_resource_scope(pg_temp.token(1))','42501');
select pg_temp.mno('select public.my_mcp_grants()','42501');
reset role;set local role authenticated;select pg_temp.ma(1);
select pg_temp.mno('select public.mcp_resource_scope(pg_temp.token(1))','42501');
select pg_temp.mno('select pg_temp.store(1,201)','42501');
select pg_temp.mno('select * from private.mcp_draft_inbox','42501');
select pg_temp.mno('select * from private.mcp_resource_tokens','42501');
select pg_temp.mok(jsonb_array_length(public.my_mcp_grants())=3,'owner grants only');
reset role;set local role drashx_mcp_executor;
select pg_temp.mno('select * from private.mcp_resource_tokens','42501');
select pg_temp.mno('select * from private.mcp_draft_inbox','42501');
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(1)) is null,'default off');
select pg_temp.mok(public.mcp_rate_scope(pg_temp.token(1))->>'status'='unauthorized','no rate while off');
select pg_temp.mno('select pg_temp.store(1,201)','42501');
reset role;
update private.mcp_controls set enabled=true;
set local role drashx_mcp_executor;
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(1))->>'canRead'='true' and public.mcp_resource_scope(pg_temp.token(1))->>'canCommentary'='false','draft gate separate');
select pg_temp.mno('select pg_temp.store(1,201)','42501');
reset role;update private.mcp_controls set drafts_enabled=true;
set local role drashx_mcp_executor;
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(1))->>'canCommentary'='true','owner consented scope');
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(3))->>'canTranslation'='false','client grant scopes');
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(4))->>'canCommentary'='false','viewer permission');
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(5)) is null and public.mcp_resource_scope(pg_temp.token(6)) is null and public.mcp_resource_scope(pg_temp.token(7)) is null,'outsider/unconfirmed/anonymous');
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(8))->>'canRead'='true' and public.mcp_resource_scope(pg_temp.token(8))->>'projectId' is null,'read-only scope');
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(9)) is null and public.mcp_resource_scope(pg_temp.token(99)) is null,'expired/unknown token');
select pg_temp.mno('select pg_temp.store(4,201)','42501');
select pg_temp.mno('select pg_temp.store(8,201)','42501');
select pg_temp.mno('select pg_temp.store(3,201,''translation'')','42501');
select pg_temp.mno('select public.mcp_store_draft(pg_temp.token(1),current_setting(''mcp.other'')::bigint,pg_temp.mu(201),''commentary'',''Gen.1.1'',current_setting(''mcp.hash''),'''',''Cross project'')','42501');
select pg_temp.mno('select public.mcp_store_draft(pg_temp.token(1),pg_temp.p(),pg_temp.mu(201),''commentary'',''Gen.1.1'',pg_temp.token(99),'''',''Wrong source'')','22023');
select pg_temp.mno('select pg_temp.store(1,201,''commentary'',''{{fn:1}}'')','22023');
do $$declare a jsonb;b jsonb;begin
 a:=pg_temp.store(1,201,'commentary','בְּרֵאשִׁית λόγος');
 perform pg_temp.mok(a->>'status'='unverified_draft' and a->>'draftId' is not null,'private draft receipt');
 perform pg_temp.mok(pg_temp.store(1,201,'commentary','בְּרֵאשִׁית λόγος')=a,'exact idempotent retry');
 perform pg_temp.mno('select pg_temp.store(1,201,''commentary'',''Changed'')','40001');
 perform pg_temp.mno('select pg_temp.store(2,201,''commentary'',''בְּרֵאשִׁית λόγος'')','40001');
 perform set_config('mcp.draft',a->>'draftId',true);
 b:=pg_temp.store(1,202,'translation','AI translation suggestion');
 perform pg_temp.mok(b->>'status'='unverified_draft','translation draft only');
 a:=pg_temp.store(3,203,'commentary','Editor private draft');
 perform set_config('mcp.editor_draft',a->>'draftId',true);
end$$;
reset role;
select pg_temp.mok(not exists(select 1 from public.commentaries where project_id=pg_temp.p()) and not exists(select 1 from public.project_verse_translations where project_id=pg_temp.p()),'never manuscript write');
set local role authenticated;select pg_temp.ma(1);
select pg_temp.mok(jsonb_array_length(public.my_mcp_drafts(pg_temp.p()))=2,'own drafts only');
select pg_temp.mok(exists(select 1 from jsonb_array_elements(public.my_mcp_drafts(pg_temp.p())) x where x->>'body'='בְּרֵאשִׁית λόγος' and x->>'status'='unverified_draft'),'Unicode and unverified marker');
select pg_temp.mok(not public.remove_my_mcp_draft(current_setting('mcp.editor_draft')::uuid),'cannot remove other draft');
select pg_temp.mok(public.remove_my_mcp_draft(current_setting('mcp.draft')::uuid),'remove own');
select pg_temp.mok(jsonb_array_length(public.my_mcp_drafts(pg_temp.p()))=1,'removed excluded');
select pg_temp.ma(2);select pg_temp.mok(jsonb_array_length(public.my_mcp_drafts(pg_temp.p()))=1,'collaborator sees own only');
select pg_temp.mok(not public.revoke_my_mcp_grant(pg_temp.mu(11)),'cannot revoke other grant');
reset role;set local role drashx_mcp_executor;
select pg_temp.mok(pg_temp.store(1,201,'commentary','בְּרֵאשִׁית λόγος')->>'status'='removed','no resurrection');
reset role;
select pg_temp.mok(not exists(select 1 from private.mcp_draft_inbox where id=current_setting('mcp.draft')::uuid and (body is not null or title is not null or source_osis is not null or source_text_hash is not null or client_label is not null)),'tombstone content and source removed');
update private.editable_translations set enabled=false where work_slug='tanakh';
set local role drashx_mcp_executor;
select pg_temp.mno('select pg_temp.store(1,204,''translation'')','42501');
reset role;update private.editable_translations set enabled=true where work_slug='tanakh';
-- Revocation must cut off same token including exact operation retry.
set local role authenticated;select pg_temp.ma(1);
select pg_temp.mok(public.revoke_my_mcp_grant(pg_temp.mu(11)),'owner revoke');
reset role;set local role drashx_mcp_executor;
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(1)) is null,'revoked scope');
select pg_temp.mno('select pg_temp.store(1,202,''translation'',''AI translation suggestion'')','42501');
-- Per actor quota not per client; 2 previous requests including removed row.
do $$begin for n in 220..237 loop perform pg_temp.store(2,n);end loop;end$$;
select pg_temp.mno('select pg_temp.store(2,238)','54000');
reset role;
delete from public.project_members where project_id=pg_temp.p() and user_id=pg_temp.mu(2);
set local role drashx_mcp_executor;select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(3)) is null,'member removal');
select pg_temp.mno('select pg_temp.store(3,203,''commentary'',''Editor private draft'')','42501');
reset role;
-- Atomic bounded operational rate counters; unknown token never gets an actor row.
insert into private.mcp_global_rate(minute,attempts) values(date_trunc('minute',now())-interval '2 hours',1);
insert into private.mcp_actor_rate(actor_id,minute,attempts) values(pg_temp.mu(1),date_trunc('minute',now())-interval '2 hours',1);
set local role drashx_mcp_executor;
select pg_temp.mok(public.mcp_rate_scope(pg_temp.token(99))->>'status'='unauthorized','unknown rate scope');
select pg_temp.mok(public.mcp_rate_scope(pg_temp.token(8))->'scope'->>'canRead'='true','read-only combined rate and scope');
do $$begin
 for n in 2..30 loop perform pg_temp.mok(public.mcp_rate_scope(pg_temp.token(2))->>'status'='allowed','actor budget');end loop;
 perform pg_temp.mok(public.mcp_rate_scope(pg_temp.token(2))->>'status'='limited','actor cap across grants');
end$$;
reset role;
select pg_temp.mok((select count(*) from private.mcp_actor_rate)=1 and (select attempts from private.mcp_actor_rate)=30,'no unknown actor row, old bucket pruned');
select pg_temp.mok((select count(*) from private.mcp_global_rate)=1,'old global bucket pruned');
delete from private.mcp_actor_rate;delete from private.mcp_global_rate;
set local role drashx_mcp_executor;
do $$begin
 for n in 1..120 loop perform pg_temp.mok(public.mcp_rate_scope(pg_temp.token(99))->>'status'='unauthorized','global invalid-token attempts');end loop;
 perform pg_temp.mok(public.mcp_rate_scope(pg_temp.token(8))->>'status'='limited','global cap');
end$$;
reset role;
select pg_temp.mok((select attempts from private.mcp_global_rate)=120 and not exists(select 1 from private.mcp_actor_rate),'global counter only, no token-specific state');
-- Current registry policy is rechecked even for exact idempotent draft retry.
update private.mcp_clients set display_label='Reviewed new name' where id=pg_temp.mu(102);
set local role drashx_mcp_executor;
select pg_temp.mok(public.mcp_resource_scope(pg_temp.token(2)) is null,'changed client label invalidates access');
select pg_temp.mno('select pg_temp.store(2,220)','42501');
reset role;update private.mcp_clients set display_label='Synthetic Client B' where id=pg_temp.mu(102);
set local role drashx_mcp_executor;
select pg_temp.mno('select pg_temp.store(2,220)','42501');
reset role;
update private.mcp_controls set enabled=false,drafts_enabled=false;
set local role authenticated;select pg_temp.ma(2);
select pg_temp.mok(public.remove_my_mcp_draft(current_setting('mcp.editor_draft')::uuid),'author removal while off and membership revoked');
reset role;
select pg_temp.mok((select count(*) from private.mcp_draft_inbox where actor_id=pg_temp.mu(1))=20,'quota exact');
select pg_temp.mok(not exists(select 1 from public.commentaries where project_id=pg_temp.p()) and not exists(select 1 from public.project_verse_translations where project_id=pg_temp.p()),'still no live writing');
rollback;
