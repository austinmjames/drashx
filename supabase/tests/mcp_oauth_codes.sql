-- Local synthetic code/refresh hashes; no real client or token issued.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists is_anonymous boolean default false;
create function pg_temp.u(n int) returns uuid language sql immutable as $$select ('27600000-0000-4000-8000-'||lpad((n+600)::text,12,'0'))::uuid$$;
create function pg_temp.hash(n int) returns text language sql immutable as $$select 'sha256:'||lpad(to_hex(n+600),64,'0')$$;
create function pg_temp.act(n int) returns void language plpgsql as $$begin
 perform set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('session_id',pg_temp.u(n+100),'is_anonymous',false)::text,true);
end$$;
create function pg_temp.ok(v boolean,msg text) returns void language plpgsql as $$begin if not coalesce(v,false) then raise exception 'Failure %',msg;end if;end$$;
create function pg_temp.no(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'Wrong error % % %',wanted,sqlstate,sqlerrm;end if;return;end;raise exception 'Allowed %',command;end$$;
create function pg_temp.challenge() returns text language sql immutable as $$select translate(trim(trailing '=' from encode(sha256(convert_to(repeat('a',64),'UTF8')),'base64')),'+/','-_')$$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(pg_temp.u(1),'oauth-fixture@example.invalid',now(),false),(pg_temp.u(2),'oauth-viewer@example.invalid',now(),false),(pg_temp.u(3),'oauth-unconfirmed@example.invalid',null,false);
insert into auth.sessions(id,user_id) select pg_temp.u(n+100),pg_temp.u(n) from generate_series(1,3)n;
insert into auth.sessions(id,user_id) values(pg_temp.u(199),pg_temp.u(1));
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,3)n cross join
(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into public.projects(slug,title,owner_id) values('mcp-oauth-fixture','OAuth private QA',pg_temp.u(1));
insert into public.project_members(project_id,user_id,role,access_level,permissions) select id,pg_temp.u(n),'viewer','read_only','{}'::text[] from public.projects cross join generate_series(2,3)n where slug='mcp-oauth-fixture';
select set_config('oauth.p',(select id::text from public.projects where slug='mcp-oauth-fixture'),true);
insert into private.mcp_clients(id,display_label,redirect_uris,can_read,can_commentary,can_translation,enabled) values
 (pg_temp.u(10),'Synthetic Client A',array['https://a.example.invalid/callback'],true,true,false,true),
 (pg_temp.u(11),'Synthetic Client B',array['https://b.example.invalid/callback'],true,true,true,true);
-- Local-only fixture issuing the service receipt on behalf of the verified test actor.
-- No application role can call the underlying register RPC directly.
create function pg_temp.register_intent(n int,p_redirect text default 'https://a.example.invalid/callback',p_resource text default 'https://www.drashx.com/api/mcp',p_label text default 'Synthetic Client A')
 returns boolean language sql security definer set search_path='' as $$
 select public.mcp_register_consent_intent(pg_temp.hash(n+200),auth.uid(),(auth.jwt()->>'session_id')::uuid,
 pg_temp.u(10),p_label,p_redirect,p_resource,current_setting('oauth.p')::bigint,true,true,false,pg_temp.challenge(),now()+interval '5 minutes')
$$;
create function pg_temp.consent(code int,confirmed boolean default true) returns uuid language plpgsql as $$
begin
 if not pg_temp.register_intent(code) then raise exception 'Fixture consent unavailable' using errcode='42501';end if;
 return public.mcp_complete_consent_intent(pg_temp.hash(code+200),pg_temp.hash(code),confirmed);
end$$;
create function pg_temp.exchange(code int,access int,refresh int,challenge text default pg_temp.challenge()) returns jsonb language sql as $$
 select public.mcp_exchange_code(pg_temp.hash(code),pg_temp.u(10),'https://a.example.invalid/callback','https://www.drashx.com/api/mcp',challenge,pg_temp.hash(access),pg_temp.hash(refresh))
$$;
create function pg_temp.rotate(old_refresh int,access int,refresh int) returns jsonb language sql as $$
 select public.mcp_rotate_refresh(pg_temp.hash(old_refresh),pg_temp.u(10),'https://www.drashx.com/api/mcp',pg_temp.hash(access),pg_temp.hash(refresh))
$$;
set local role authenticated;select pg_temp.act(1);
select pg_temp.ok(public.mcp_my_consent_projects(true,false,null,24) is null,'disabled selector denied');
select pg_temp.no('select pg_temp.consent(20)','42501');
select pg_temp.no('select pg_temp.exchange(20,21,22)','42501');
reset role;
update private.mcp_controls set enabled=true,drafts_enabled=true;
set local role authenticated;select pg_temp.act(1);
select pg_temp.ok(jsonb_array_length(public.mcp_my_consent_projects(true,false,null,24)->'items')=1,'owner eligible');
select pg_temp.ok(public.mcp_my_consent_project(current_setting('oauth.p')::bigint,true,true)->>'title'='OAuth private QA','exact authorized title');
select pg_temp.ok(public.mcp_my_consent_projects(false,false,null,24) is null,'read only has no project');
select pg_temp.ok(public.mcp_my_consent_projects(true,false,null,51) is null,'invalid page size');
select pg_temp.ok(jsonb_array_length(public.mcp_my_consent_projects(true,false,current_setting('oauth.p')::bigint,1)->'items')=0,'keyset cursor');
select pg_temp.no('select private.mcp_project_selector_actor()','42501');
select pg_temp.no('select pg_temp.consent(20,false)','42501');
select pg_temp.no('select private.mcp_authorize_code(pg_temp.u(10),''https://a.example.invalid/callback'',''https://www.drashx.com/api/mcp'',null,true,false,false,pg_temp.challenge(),pg_temp.hash(20),true)','42501');
select pg_temp.no('select public.mcp_register_consent_intent(pg_temp.hash(200),pg_temp.u(1),pg_temp.u(101),pg_temp.u(10),''Synthetic Client A'',''https://a.example.invalid/callback'',''https://www.drashx.com/api/mcp'',null,true,false,false,pg_temp.challenge(),now()+interval ''5 minutes'')','42501');
select pg_temp.ok(not pg_temp.register_intent(20,'https://evil.example/callback'),'unregistered redirect rejected');
select pg_temp.ok(not pg_temp.register_intent(20,'https://a.example.invalid/callback','https://www.drashx.com/api/mcp','Incorrect visible label'),'stale or wrong shown client label refused');
select pg_temp.ok(not pg_temp.register_intent(20,'https://a.example.invalid/callback','https://evil.example/mcp'),'wrong resource rejected');
select pg_temp.act(2);
select pg_temp.ok(jsonb_array_length(public.mcp_my_consent_projects(true,false,null,24)->'items')=0,'viewer excluded');
select pg_temp.ok(public.mcp_my_consent_project(current_setting('oauth.p')::bigint,true,false) is null,'viewer cannot read title');
select pg_temp.no('select pg_temp.consent(20)','42501');
select pg_temp.act(3);
select pg_temp.ok(public.mcp_my_consent_projects(true,false,null,24) is null,'unconfirmed actor excluded');
select pg_temp.no('select pg_temp.consent(20)','42501');
select pg_temp.act(1);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(999),pg_temp.hash(20),true)','42501');
select pg_temp.ok(pg_temp.register_intent(20),'service receipt registered');
select pg_temp.act(2);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(220),pg_temp.hash(20),true)','42501');
select pg_temp.act(1);
select set_config('request.jwt.claims',jsonb_build_object('session_id',pg_temp.u(199),'is_anonymous',false)::text,true);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(220),pg_temp.hash(20),true)','42501');
select pg_temp.act(1);
select set_config('oauth.grant1',public.mcp_complete_consent_intent(pg_temp.hash(220),pg_temp.hash(20),true)::text,true);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(220),pg_temp.hash(25),true)','42501');
select pg_temp.ok(not pg_temp.register_intent(20),'same digest cannot be registered again after consumption');
select pg_temp.ok(pg_temp.register_intent(26),'denial fixture registered');
select pg_temp.ok(public.mcp_deny_consent_intent(pg_temp.hash(226)),'explicit denial consumes receipt');
select pg_temp.ok(not public.mcp_deny_consent_intent(pg_temp.hash(226)),'denial replay refused');
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(226),pg_temp.hash(26),true)','42501');
select pg_temp.ok(pg_temp.register_intent(27),'expiry fixture registered');
reset role;
update private.mcp_consent_intents set issued_at=now()-interval '6 minutes',expires_at=now()-interval '1 minute' where intent_hash=pg_temp.hash(227);
set local role authenticated;select pg_temp.act(1);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(227),pg_temp.hash(27),true)','42501');
select pg_temp.ok(pg_temp.register_intent(28),'logout fixture registered');
reset role;delete from auth.sessions where id=pg_temp.u(101);
set local role authenticated;select pg_temp.act(1);
select pg_temp.ok(public.mcp_my_consent_projects(true,false,null,24) is null,'revoked session selector unavailable');
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(228),pg_temp.hash(28),true)','42501');
reset role;insert into auth.sessions(id,user_id) values(pg_temp.u(101),pg_temp.u(1));
set local role authenticated;select pg_temp.act(1);

select pg_temp.ok(jsonb_array_length(public.my_mcp_grants())=1,'explicit grant');
reset role;set local role drashx_mcp_executor;
select pg_temp.no('select public.mcp_my_consent_projects(true,false,null,24)','42501');
select pg_temp.no('select public.mcp_my_consent_project(1,true,false)','42501');
select pg_temp.no('select pg_temp.consent(99)','42501');
select pg_temp.no('select * from private.mcp_oauth_codes','42501');
select pg_temp.no('select * from private.mcp_consent_intents','42501');
select pg_temp.no('select * from private.mcp_oauth_rate','42501');
select pg_temp.ok(not public.mcp_oauth_attempt('unknown'),'unknown endpoint rejected');
select pg_temp.ok(bool_and(v),'bounded first 120 requests') from (select public.mcp_oauth_attempt('token') v from generate_series(1,120)) t;
select pg_temp.ok(not public.mcp_oauth_attempt('token'),'121st request refused');
select pg_temp.ok(public.mcp_oauth_attempt('authorize'),'separate fixed endpoint budget');
select pg_temp.no('select * from private.mcp_refresh_tokens','42501');
select pg_temp.ok(pg_temp.exchange(20,21,22,'invalid-challenge')->>'status'='invalid_grant','wrong verifier');
select pg_temp.ok(public.mcp_exchange_code(pg_temp.hash(20),pg_temp.u(11),'https://b.example.invalid/callback','https://www.drashx.com/api/mcp',pg_temp.challenge(),pg_temp.hash(21),pg_temp.hash(22))->>'status'='invalid_grant','wrong client/redirect');
select pg_temp.ok(public.mcp_exchange_code(pg_temp.hash(20),pg_temp.u(10),'https://a.example.invalid/callback','https://wrong.example/mcp',pg_temp.challenge(),pg_temp.hash(21),pg_temp.hash(22))->>'status'='invalid_grant','wrong audience');
select pg_temp.ok(pg_temp.exchange(20,21,22)->>'scope'='scripture:read draft:commentary','code exchange exact');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(21))->>'canCommentary'='true','purpose access token');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(22)) is null,'refresh token cannot access resource');
select pg_temp.ok(pg_temp.exchange(20,23,24)->>'status'='invalid_grant','code replay');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(21)) is null,'code replay revoked grant');
reset role;set local role authenticated;select pg_temp.act(1);
select set_config('oauth.grant2',pg_temp.consent(30)::text,true);
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.exchange(30,31,32)->>'status'='issued','second grant');
select pg_temp.ok(pg_temp.rotate(32,33,34)->>'status'='issued','refresh rotation');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(33))->>'canRead'='true','rotated token');
select pg_temp.ok(public.mcp_rotate_refresh(pg_temp.hash(34),pg_temp.u(11),'https://www.drashx.com/api/mcp',pg_temp.hash(35),pg_temp.hash(36))->>'status'='invalid_grant','cross-client refresh refused');
select pg_temp.ok(pg_temp.rotate(32,35,36)->>'status'='invalid_grant','refresh replay refused');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(31)) is null and public.mcp_resource_scope(pg_temp.hash(33)) is null,'family revoked on reuse');
reset role;set local role authenticated;select pg_temp.act(1);
select set_config('oauth.grant3',pg_temp.consent(40)::text,true);
reset role;update private.mcp_oauth_codes set issued_at=now()-interval '6 minutes',expires_at=now()-interval '1 minute' where code_hash=pg_temp.hash(40);
set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.exchange(40,41,42)->>'status'='invalid_grant','expired code');
reset role;set local role authenticated;select pg_temp.act(1);
select set_config('oauth.grant4',pg_temp.consent(50)::text,true);
select pg_temp.ok(public.revoke_my_mcp_grant(current_setting('oauth.grant4')::uuid),'revoke before exchange');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.exchange(50,51,52)->>'status'='invalid_grant','revoked grant cannot exchange');
reset role;
select pg_temp.ok((select count(*) from private.mcp_resource_tokens where grant_id in(select id from private.mcp_grants where actor_id=pg_temp.u(1)))=3,'only exact exchanges minted tokens');
select pg_temp.ok((select count(*) from private.mcp_refresh_tokens where grant_id in(select id from private.mcp_grants where actor_id=pg_temp.u(1)))=3,'only exact rotations');
select pg_temp.ok(not exists(select 1 from private.mcp_draft_inbox where actor_id=pg_temp.u(1)),'OAuth never writes draft by itself');
-- Registry identity and client policy are independent of the actor's project permissions.
insert into private.mcp_clients(id,display_label,redirect_uris,external_client_id,can_read) values
 (pg_temp.u(12),'Pinned metadata fixture',array['https://c.example.invalid/callback'],'https://c.example.invalid/client.json',true);
select pg_temp.no('update private.mcp_clients set external_client_id=''https://other.example.invalid/client.json'' where id=pg_temp.u(12)','22023');
select pg_temp.no('update private.mcp_clients set id=pg_temp.u(15) where id=pg_temp.u(12)','22023');
select pg_temp.no('insert into private.mcp_clients(id,display_label,redirect_uris,external_client_id) values(pg_temp.u(13),''Duplicate'',array[''https://c.example.invalid/callback''],''https://c.example.invalid/client.json'')','23505');
select pg_temp.no('update private.mcp_clients set enabled=true where id=pg_temp.u(12)','23514');
select pg_temp.no('insert into private.mcp_clients(id,display_label,redirect_uris,enabled) values(pg_temp.u(14),''No scopes'',array[''https://d.example.invalid/callback''],true)','23514');
select set_config('oauth.version',(select policy_version::text from private.mcp_clients where id=pg_temp.u(10)),true);
update private.mcp_clients set policy_version=gen_random_uuid() where id=pg_temp.u(10);
select pg_temp.ok((select policy_version::text=current_setting('oauth.version') from private.mcp_clients where id=pg_temp.u(10)),'direct generation rewrite ignored');
set local role drashx_mcp_executor;select pg_temp.act(1);
select pg_temp.no('select * from private.mcp_clients','42501');
select pg_temp.no('select private.mcp_client_policy_guard()','42501');
select pg_temp.no('select private.mcp_cimd_epoch_guard()','42501');
select pg_temp.ok(not public.mcp_register_consent_intent(pg_temp.hash(299),pg_temp.u(1),pg_temp.u(101),pg_temp.u(10),'Synthetic Client A','https://a.example.invalid/callback','https://www.drashx.com/api/mcp',current_setting('oauth.p')::bigint,true,false,true,pg_temp.challenge(),now()+interval '5 minutes'),'client cannot request translation even for owner');
select pg_temp.ok(not public.mcp_register_consent_intent(pg_temp.hash(298),pg_temp.u(1),pg_temp.u(101),pg_temp.u(12),'Pinned metadata fixture','https://c.example.invalid/callback','https://www.drashx.com/api/mcp',null,true,false,false,pg_temp.challenge(),now()+interval '5 minutes'),'URL registry cannot bypass external mapping using UUID');
reset role;set local role authenticated;select pg_temp.act(1);
select pg_temp.ok(pg_temp.consent(60) is not null,'policy fixture grant');
select pg_temp.ok(pg_temp.consent(70) is not null,'unexchanged code fixture');
select pg_temp.ok(pg_temp.register_intent(80),'unconsumed policy receipt fixture');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.exchange(60,61,62)->>'status'='issued','initial client policy valid');
reset role;update private.mcp_clients set can_commentary=false where id=pg_temp.u(10);
select pg_temp.ok((select policy_version::text<>current_setting('oauth.version') from private.mcp_clients where id=pg_temp.u(10)),'policy generation changed');
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(61)) is null,'narrowing client policy invalidates entire issued grant');
select pg_temp.ok(pg_temp.rotate(62,63,64)->>'status'='invalid_grant','narrowed client refresh denied');
select pg_temp.ok(pg_temp.exchange(70,71,72)->>'status'='invalid_grant','narrowed client pending code denied');
reset role;update private.mcp_clients set can_commentary=true where id=pg_temp.u(10);
set local role authenticated;select pg_temp.act(1);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(280),pg_temp.hash(80),true)','42501');
select pg_temp.ok(pg_temp.consent(90) is not null,'new reviewed consent after policy change');
select pg_temp.ok((select count(*)=1 from jsonb_array_elements(public.my_mcp_grants()) g where g->>'clientPolicyCurrent'='true'),'owner grant list distinguishes stale client policy');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(61)) is null and pg_temp.rotate(62,63,64)->>'status'='invalid_grant' and pg_temp.exchange(70,71,72)->>'status'='invalid_grant','restoring old policy does not revive tokens or codes');
select pg_temp.ok(pg_temp.exchange(90,91,92)->>'status'='issued','new grant works');
reset role;update private.mcp_clients set enabled=false where id=pg_temp.u(10);
update private.mcp_clients set enabled=true where id=pg_temp.u(10);
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(91)) is null and pg_temp.rotate(92,93,94)->>'status'='invalid_grant','disable and reenable cannot revive grant');
reset role;
-- URL clients require exact external ID + reviewed document digest, separate default-off control.
select pg_temp.ok(not(select cimd_enabled from private.mcp_controls where singleton),'CIMD defaults off');
update private.mcp_clients set document_hash=pg_temp.hash(800),enabled=true where id=pg_temp.u(12);
create function pg_temp.cimd_receipt(n int,external_id text default 'https://c.example.invalid/client.json',digest text default pg_temp.hash(800)) returns boolean
 language sql as $$select public.mcp_register_consent_intent(pg_temp.hash(n+200),pg_temp.u(2),pg_temp.u(102),pg_temp.u(12),'Pinned metadata fixture','https://c.example.invalid/callback','https://www.drashx.com/api/mcp',null,true,false,false,pg_temp.challenge(),now()+interval '5 minutes',external_id,digest)$$;
create function pg_temp.cimd_exchange(n int,external_id text default 'https://c.example.invalid/client.json',digest text default pg_temp.hash(800)) returns jsonb
 language sql as $$select public.mcp_exchange_code(pg_temp.hash(n),pg_temp.u(12),'https://c.example.invalid/callback','https://www.drashx.com/api/mcp',pg_temp.challenge(),pg_temp.hash(n+1),pg_temp.hash(n+2),external_id,digest)$$;
create function pg_temp.cimd_rotate(n int,external_id text default 'https://c.example.invalid/client.json',digest text default pg_temp.hash(800)) returns jsonb
 language sql as $$select public.mcp_rotate_refresh(pg_temp.hash(n),pg_temp.u(12),'https://www.drashx.com/api/mcp',pg_temp.hash(n+1),pg_temp.hash(n+2),external_id,digest)$$;
set local role drashx_mcp_executor;
select pg_temp.ok(not pg_temp.cimd_receipt(100),'CIMD gate denies even exact registered URL/digest');
reset role;update private.mcp_controls set cimd_enabled=true;
set local role drashx_mcp_executor;
select pg_temp.ok(not pg_temp.cimd_receipt(100,null,null),'UUID alias refused');
select pg_temp.ok(not pg_temp.cimd_receipt(100,'https://wrong.example.invalid/client.json'),'wrong external identity refused');
select pg_temp.ok(not pg_temp.cimd_receipt(100,'https://c.example.invalid/client.json',pg_temp.hash(801)),'unreviewed digest refused');
select pg_temp.ok(pg_temp.cimd_receipt(100),'exact pinned consent receipt');
reset role;set local role authenticated;select pg_temp.act(2);
select pg_temp.ok(public.mcp_complete_consent_intent(pg_temp.hash(300),pg_temp.hash(100),true) is not null,'URL client explicit consent');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.cimd_exchange(100,null,null)->>'status'='invalid_grant','UUID exchange alias denied');
select pg_temp.ok(pg_temp.cimd_exchange(100,'https://wrong.example.invalid/client.json')->>'status'='invalid_grant','wrong URL exchange denied');
select pg_temp.ok(pg_temp.cimd_exchange(100,'https://c.example.invalid/client.json',pg_temp.hash(801))->>'status'='invalid_grant','wrong digest exchange denied');
select pg_temp.ok(pg_temp.cimd_exchange(100)->>'status'='issued','exact URL and digest code exchange');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(101))->>'canRead'='true','URL grant current');
select pg_temp.ok(pg_temp.cimd_rotate(102,null,null)->>'status'='invalid_grant','UUID refresh alias denied');
select pg_temp.ok(pg_temp.cimd_rotate(102,'https://wrong.example.invalid/client.json')->>'status'='invalid_grant','wrong URL refresh denied');
select pg_temp.ok(pg_temp.cimd_rotate(102,'https://c.example.invalid/client.json',pg_temp.hash(801))->>'status'='invalid_grant','wrong digest refresh denied');
select pg_temp.ok(pg_temp.cimd_rotate(102)->>'status'='issued','exact URL refresh rotates');
select pg_temp.ok(pg_temp.cimd_receipt(110) and pg_temp.cimd_receipt(115),'pending receipt and code fixture');
reset role;set local role authenticated;select pg_temp.act(2);
select pg_temp.ok(public.mcp_complete_consent_intent(pg_temp.hash(315),pg_temp.hash(115),true) is not null,'unexchanged code before stop');
reset role;
select set_config('oauth.old_epoch',(select cimd_epoch::text from private.mcp_controls where singleton),true);
update private.mcp_controls set cimd_epoch=pg_temp.u(999);
select pg_temp.ok((select cimd_epoch::text=current_setting('oauth.old_epoch') from private.mcp_controls where singleton),'operator cannot set epoch directly');
update private.mcp_controls set cimd_enabled=false;
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(103)) is null and pg_temp.cimd_rotate(104)->>'status'='invalid_grant' and pg_temp.cimd_exchange(115)->>'status'='invalid_grant','CIMD gate off blocks access refresh code');
reset role;update private.mcp_controls set cimd_enabled=true,cimd_epoch=current_setting('oauth.old_epoch')::uuid;
select pg_temp.ok((select cimd_epoch::text<>current_setting('oauth.old_epoch') from private.mcp_controls where singleton),'restart generates new epoch even with supplied old epoch');
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(103)) is null and pg_temp.cimd_rotate(104)->>'status'='invalid_grant' and pg_temp.cimd_exchange(115)->>'status'='invalid_grant','restart never revives access refresh code');
reset role;set local role authenticated;select pg_temp.act(2);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(310),pg_temp.hash(110),true)','42501');
select pg_temp.ok((select count(*)=0 from jsonb_array_elements(public.my_mcp_grants()) g where g->>'clientPolicyCurrent'='true'),'owner list marks stopped grants stale');
reset role;
select pg_temp.ok((select consumed_at is null from private.mcp_oauth_codes where code_hash=pg_temp.hash(115)) and (select used_at is null from private.mcp_refresh_tokens where refresh_hash=pg_temp.hash(104)) and (select consumed_at is null from private.mcp_consent_intents where intent_hash=pg_temp.hash(310)),'stale rejection does not consume');
set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.cimd_receipt(120) and pg_temp.cimd_receipt(130),'new consent after restart');
reset role;set local role authenticated;select pg_temp.act(2);
select pg_temp.ok(public.mcp_complete_consent_intent(pg_temp.hash(320),pg_temp.hash(120),true) is not null,'new epoch explicit consent');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.cimd_exchange(120)->>'status'='issued','new epoch exchanges');
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(121))->>'canRead'='true','new epoch works');
reset role;update private.mcp_clients set document_hash=pg_temp.hash(801) where id=pg_temp.u(12);
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(121)) is null,'document change revokes access');
select pg_temp.ok(pg_temp.cimd_rotate(122)->>'status'='invalid_grant','document change denies old refresh');
reset role;update private.mcp_clients set document_hash=pg_temp.hash(800) where id=pg_temp.u(12);
set local role authenticated;select pg_temp.act(2);
select pg_temp.no('select public.mcp_complete_consent_intent(pg_temp.hash(330),pg_temp.hash(130),true)','42501');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(121)) is null and pg_temp.cimd_rotate(122)->>'status'='invalid_grant','restored digest never revives grant');
select pg_temp.ok(pg_temp.cimd_receipt(140),'new consent after digest change');
reset role;set local role authenticated;select pg_temp.act(2);
select pg_temp.ok(public.mcp_complete_consent_intent(pg_temp.hash(340),pg_temp.hash(140),true) is not null,'fresh grant for global stop');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.cimd_exchange(140)->>'status'='issued','fresh grant before global stop');
reset role;update private.mcp_controls set enabled=false;
update private.mcp_controls set enabled=true;
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(141)) is null and pg_temp.cimd_rotate(142)->>'status'='invalid_grant','global stop restart permanently fences URL grant');
reset role;
set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.cimd_receipt(150),'new receipt before resource change');
select pg_temp.ok(public.mcp_register_consent_intent(pg_temp.hash(360),pg_temp.u(2),pg_temp.u(102),pg_temp.u(11),'Synthetic Client B','https://b.example.invalid/callback','https://www.drashx.com/api/mcp',null,true,false,false,pg_temp.challenge(),now()+interval '5 minutes'),'static client receipt');
reset role;set local role authenticated;select pg_temp.act(2);
select pg_temp.ok(public.mcp_complete_consent_intent(pg_temp.hash(350),pg_temp.hash(150),true) is not null,'fresh URL grant for resource change');
select pg_temp.ok(public.mcp_complete_consent_intent(pg_temp.hash(360),pg_temp.hash(160),true) is not null,'static client explicit consent');
reset role;set local role drashx_mcp_executor;
select pg_temp.ok(pg_temp.cimd_exchange(150)->>'status'='issued','URL grant before resource change');
select pg_temp.ok(public.mcp_exchange_code(pg_temp.hash(160),pg_temp.u(11),'https://b.example.invalid/callback','https://www.drashx.com/api/mcp',pg_temp.challenge(),pg_temp.hash(161),pg_temp.hash(162))->>'status'='issued','static client exchange');
reset role;
select set_config('oauth.draft_epoch',(select cimd_epoch::text from private.mcp_controls where singleton),true);
update private.mcp_controls set drafts_enabled=false;
update private.mcp_controls set drafts_enabled=true;
select pg_temp.ok((select cimd_epoch::text=current_setting('oauth.draft_epoch') from private.mcp_controls where singleton),'draft switch alone preserves external read grant epoch');
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(151))->>'canRead'='true','draft switch preserves URL read');
reset role;
update private.mcp_controls set resource_url='https://qa.example.invalid/api/mcp';
update private.mcp_controls set resource_url='https://www.drashx.com/api/mcp';
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(151)) is null and pg_temp.cimd_rotate(152)->>'status'='invalid_grant','resource change and restoration never revives URL grant');
reset role;update private.mcp_controls set cimd_enabled=false;
update private.mcp_controls set cimd_enabled=true;
set local role drashx_mcp_executor;
select pg_temp.ok(public.mcp_resource_scope(pg_temp.hash(161))->>'canRead'='true','CIMD restart leaves static grants unchanged');
reset role;update private.mcp_controls set cimd_enabled=false;
-- Selection-only fixtures: mixed scope, publication, keyset and role boundaries.
insert into public.projects(slug,title,owner_id) values
 ('mcp-selection-published','Published QA',pg_temp.u(1)),
 ('mcp-selection-extra','Extra private QA',pg_temp.u(1)),
 ('mcp-selection-custom','Custom commentary QA',pg_temp.u(2)),
 ('mcp-selection-outside','Other user QA',pg_temp.u(2));
insert into public.project_members(project_id,user_id,role,access_level,permissions)
 select id,pg_temp.u(1),'viewer','custom',array['add_commentary'] from public.projects where slug='mcp-selection-custom';
insert into private.project_publications(project_id,published,title,consented_by,consented_at)
 select id,true,title,pg_temp.u(1),now() from public.projects where slug='mcp-selection-published';
select set_config('oauth.custom',(select id::text from public.projects where slug='mcp-selection-custom'),true),
 set_config('oauth.published',(select id::text from public.projects where slug='mcp-selection-published'),true),
 set_config('oauth.outside',(select id::text from public.projects where slug='mcp-selection-outside'),true);
set local role authenticated;select pg_temp.act(1);
select pg_temp.ok(jsonb_array_length(public.mcp_my_consent_projects(true,false,null,24)->'items')=3,'private owner and custom comment-only');
select pg_temp.ok(jsonb_array_length(public.mcp_my_consent_projects(true,true,null,24)->'items')=2,'all requested scopes required');
select pg_temp.ok(public.mcp_my_consent_project(current_setting('oauth.custom')::bigint,true,false)->>'title'='Custom commentary QA','custom comment permission');
select pg_temp.ok(public.mcp_my_consent_project(current_setting('oauth.custom')::bigint,true,true) is null,'custom missing translation denied');
select pg_temp.ok(public.mcp_my_consent_project(current_setting('oauth.published')::bigint,true,false) is null,'published project denied');
select pg_temp.ok(public.mcp_my_consent_project(current_setting('oauth.outside')::bigint,true,false) is null,'nonmember title denied');
select pg_temp.ok((public.mcp_my_consent_projects(true,false,null,1)->>'nextId')::bigint=current_setting('oauth.p')::bigint,'page cursor exact');
select pg_temp.ok(jsonb_array_length(public.mcp_my_consent_projects(true,false,current_setting('oauth.p')::bigint,2)->'items')=2 and
 public.mcp_my_consent_projects(true,false,current_setting('oauth.p')::bigint,2)->>'nextId' is null,'last page');
reset role;
set local role anon;select pg_temp.no('select public.mcp_my_consent_projects(true,false,null,24)','42501');
reset role;
set local role service_role;select pg_temp.no('select public.mcp_my_consent_project(1,true,false)','42501');
reset role;
rollback;
