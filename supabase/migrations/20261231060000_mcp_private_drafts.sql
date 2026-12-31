-- AUS-276: isolated MCP resource-grant and private draft inbox foundation.
-- No token minting, OAuth provider activation, registered clients, external
-- transport, direct manuscript writes, or publication. All controls off.
begin;
set local lock_timeout='5s';
-- A dedicated, no-login role confines future gateway RPCs. Do not provision
-- membership/credentials here or place Supabase's broad service key in Vercel.
create role drashx_mcp_executor nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema public to drashx_mcp_executor;
create table private.mcp_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false,drafts_enabled boolean not null default false,cimd_enabled boolean not null default false,cimd_epoch uuid not null default gen_random_uuid(),resource_url text not null default 'https://www.drashx.com/api/mcp' check(resource_url~'^https://[a-zA-Z0-9.-]+/api/mcp$'));
-- A stop/restart or resource change is a permanent external authorization
-- boundary, not a pause. Only the database generates its epoch.
create function private.mcp_cimd_epoch_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then new.cimd_epoch:=gen_random_uuid();return new;end if;
 if row(new.enabled,new.cimd_enabled,new.resource_url) is distinct from row(old.enabled,old.cimd_enabled,old.resource_url)
 then new.cimd_epoch:=gen_random_uuid();else new.cimd_epoch:=old.cimd_epoch;end if;
 return new;
end$$;
create trigger mcp_cimd_epoch_guard before insert or update on private.mcp_controls
 for each row execute function private.mcp_cimd_epoch_guard();
revoke all on function private.mcp_cimd_epoch_guard() from public,anon,authenticated,service_role,drashx_mcp_executor;
insert into private.mcp_controls default values;
-- Explicitly reviewed public OAuth clients. The registry stays empty.
-- Nullable external identity binds a pinned CIMD document; the separate
-- default-off CIMD control and reviewed digest are required for URL clients.
create table private.mcp_clients(
 id uuid primary key,display_label text not null check(char_length(btrim(display_label)) between 1 and 80 and display_label=btrim(display_label) and display_label!~'[@<>[:cntrl:]]'),
 redirect_uris text[] not null check(cardinality(redirect_uris) between 1 and 5 and array_position(redirect_uris,null) is null),
 external_client_id text unique check(external_client_id is null or (char_length(external_client_id)<=2048 and external_client_id~'^https://[a-z0-9.-]+/[^?#[:space:]]+$')),
 document_hash text check(document_hash~'^sha256:[a-f0-9]{64}$'),
 can_read boolean not null default false,can_commentary boolean not null default false,can_translation boolean not null default false,
 policy_version uuid not null default gen_random_uuid(),
 enabled boolean not null default false,
 check(not enabled or (can_read or can_commentary or can_translation)),
 check(external_client_id is not null or document_hash is null),
 check(not enabled or external_client_id is null or document_hash is not null)
);
-- No UUID reassignment or switch between static and URL identities. Every
-- authority-affecting change rotates a random generation, so restoring the
-- old policy or deleting/recreating an unreferenced fixture never revives an
-- old code, consent receipt or grant. Retire production registrations in place.
create function private.mcp_client_policy_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then new.policy_version:=gen_random_uuid();return new;end if;
 if new.id is distinct from old.id or new.external_client_id is distinct from old.external_client_id
 then raise exception 'Connector identity is immutable' using errcode='22023';end if;
 if row(new.display_label,new.redirect_uris,new.can_read,new.can_commentary,new.can_translation,new.enabled,new.document_hash)
 is distinct from row(old.display_label,old.redirect_uris,old.can_read,old.can_commentary,old.can_translation,old.enabled,old.document_hash)
 then new.policy_version:=gen_random_uuid();else new.policy_version:=old.policy_version;end if;
 return new;
end$$;
create trigger mcp_client_policy_guard before insert or update on private.mcp_clients
 for each row execute function private.mcp_client_policy_guard();
revoke all on function private.mcp_client_policy_guard() from public,anon,authenticated,service_role,drashx_mcp_executor;
alter table private.mcp_clients enable row level security;
revoke all on private.mcp_clients from public,anon,authenticated,service_role,drashx_mcp_executor;
create table private.mcp_grants(
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null references auth.users(id) on delete cascade,
 project_id bigint references public.projects(id) on delete cascade,
 client_id uuid not null references private.mcp_clients(id) on delete restrict,
 client_policy_version uuid not null,
 client_external_id text,client_document_hash text,cimd_epoch uuid,
 check((client_external_id is null)=(cimd_epoch is null)),
 resource_url text not null default 'https://www.drashx.com/api/mcp',
 client_label text not null check(char_length(btrim(client_label)) between 1 and 80 and client_label=btrim(client_label) and client_label!~'[@<>[:cntrl:]]'),
 can_read boolean not null default false,can_commentary boolean not null default false,can_translation boolean not null default false,
 granted_at timestamptz not null default now(),expires_at timestamptz not null,revoked_at timestamptz,
 check(expires_at>granted_at and expires_at-granted_at<=interval '30 days'),
 check(can_read or can_commentary or can_translation),
 check(project_id is not null or (can_read and not can_commentary and not can_translation))
);
create index mcp_grants_actor_idx on private.mcp_grants(actor_id,granted_at desc);
create index mcp_grants_project_idx on private.mcp_grants(project_id);
create index mcp_grants_client_idx on private.mcp_grants(client_id);
create table private.mcp_resource_tokens(
 token_hash text primary key check(token_hash~'^sha256:[a-f0-9]{64}$'),
 grant_id uuid not null references private.mcp_grants(id) on delete cascade,
 can_read boolean not null default false,can_commentary boolean not null default false,can_translation boolean not null default false,
 issued_at timestamptz not null default now(),expires_at timestamptz not null,revoked_at timestamptz,
 check(can_read or can_commentary or can_translation),
 check(expires_at>issued_at and expires_at-issued_at<=interval '15 minutes')
);
create index mcp_resource_tokens_grant_idx on private.mcp_resource_tokens(grant_id);
create table private.mcp_draft_inbox(
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null references auth.users(id) on delete cascade,
 project_id bigint not null references public.projects(id) on delete cascade,
 grant_id uuid references private.mcp_grants(id) on delete set null,
 client_id uuid not null,client_label text,request_id uuid not null,
 kind text not null check(kind in ('commentary','translation')),
 source_osis text,source_text_hash text check(source_text_hash~'^sha256:[a-f0-9]{64}$'),
 source_work text,source_url text,source_credit text,source_license text,
 request_digest text not null check(request_digest~'^sha256:[a-f0-9]{64}$'),
 title text,body text,created_at timestamptz not null default now(),removed_at timestamptz,
 unique(actor_id,request_id),
 check((removed_at is null and body is not null and char_length(btrim(body)) between 1 and 8000 and title is not null
  and client_label is not null and source_osis is not null and source_text_hash is not null and source_work is not null and source_url is not null and source_credit is not null and source_license is not null) or
 (removed_at is not null and body is null and title is null and client_label is null and source_osis is null and source_text_hash is null and source_work is null and source_url is null and source_credit is null and source_license is null))
);
create index mcp_draft_actor_idx on private.mcp_draft_inbox(actor_id,created_at desc,id desc);
create index mcp_draft_project_idx on private.mcp_draft_inbox(project_id);
create index mcp_draft_grant_idx on private.mcp_draft_inbox(grant_id);
create table private.mcp_oauth_codes(
 code_hash text primary key check(code_hash~'^sha256:[a-f0-9]{64}$'),
 grant_id uuid not null references private.mcp_grants(id) on delete cascade,
 redirect_uri text not null,
 challenge text not null check(challenge~'^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'),
 issued_at timestamptz not null default now(),expires_at timestamptz not null,consumed_at timestamptz,
 check(expires_at>issued_at and expires_at-issued_at<=interval '5 minutes')
);
create index mcp_oauth_codes_grant_idx on private.mcp_oauth_codes(grant_id);
create table private.mcp_refresh_tokens(
 refresh_hash text primary key check(refresh_hash~'^sha256:[a-f0-9]{64}$'),
 grant_id uuid not null references private.mcp_grants(id) on delete cascade,
 issued_at timestamptz not null default now(),expires_at timestamptz not null,used_at timestamptz,
 check(expires_at>issued_at and expires_at-issued_at<=interval '30 days')
);
create index mcp_refresh_grant_idx on private.mcp_refresh_tokens(grant_id);
alter table private.mcp_oauth_codes enable row level security;
alter table private.mcp_refresh_tokens enable row level security;
revoke all on private.mcp_oauth_codes,private.mcp_refresh_tokens from public,anon,authenticated,service_role,drashx_mcp_executor;

-- Bounded operational counters only, no query, request ID, IP, or unknown
-- token hash retained. Stale minute buckets are pruned within an hour.
create table private.mcp_global_rate(minute timestamptz primary key,attempts integer not null check(attempts between 1 and 120));
create table private.mcp_actor_rate(actor_id uuid not null references auth.users(id) on delete cascade,minute timestamptz not null,attempts integer not null check(attempts between 1 and 30),primary key(actor_id,minute));
create index mcp_actor_rate_minute_idx on private.mcp_actor_rate(minute);
alter table private.mcp_global_rate enable row level security;
alter table private.mcp_actor_rate enable row level security;
revoke all on private.mcp_global_rate,private.mcp_actor_rate from public,anon,authenticated,service_role,drashx_mcp_executor;
alter table private.mcp_controls enable row level security;
alter table private.mcp_grants enable row level security;
alter table private.mcp_resource_tokens enable row level security;
alter table private.mcp_draft_inbox enable row level security;
revoke all on private.mcp_controls,private.mcp_grants,private.mcp_resource_tokens,private.mcp_draft_inbox from public,anon,authenticated,service_role,drashx_mcp_executor;

-- The dedicated resource gateway must validate the OAuth resource audience
-- and hash its short-lived, high-entropy access token. It never receives a
-- general Supabase JWT to pass through. No public issuance path is included.
create function private.mcp_actor_allowed(p_actor uuid) returns boolean language sql stable set search_path='' as $$
 select p_actor is not null and private.publication_actor_eligible(p_actor)
 and exists(select 1 from auth.users u where u.id=p_actor and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
 and not exists(select 1 from
  (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
  where not exists(select 1 from public.legal_acceptances a where a.user_id=p_actor and a.slug=d.slug and a.version=d.version))
$$;
create function private.mcp_project_permission(p_project bigint,p_actor uuid,p_kind text) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.projects p join public.project_members m on m.project_id=p.id and m.user_id=p_actor
 where p.id=p_project and (m.role='owner')=(p.owner_id=p_actor)
 and not exists(select 1 from private.project_publications v where v.project_id=p.id and v.published)
 and (p_kind is null or
  (m.role='owner' or coalesce(m.access_level,case when m.role='editor' then 'full_editor' else 'read_only' end) in ('admin','full_editor') or
   (m.access_level='custom' and (case when p_kind='commentary' then 'add_commentary' when p_kind='translation' then 'edit_translation' end)=any(m.permissions)))))
$$;
create function private.mcp_digest(p_value text) returns text language sql immutable set search_path='' as $$
 select 'sha256:'||encode(sha256(convert_to(p_value,'UTF8')),'hex')
$$;
create function private.mcp_grant_current(p_grant private.mcp_grants) returns boolean language sql stable set search_path='' as $$
 select p_grant.id is not null and p_grant.revoked_at is null and p_grant.expires_at>now()
  and exists(select 1 from private.mcp_clients c where c.id=p_grant.client_id and c.enabled
  and c.external_client_id is not distinct from p_grant.client_external_id and c.document_hash is not distinct from p_grant.client_document_hash and c.policy_version=p_grant.client_policy_version and c.display_label=p_grant.client_label
  and (not p_grant.can_read or c.can_read) and (not p_grant.can_commentary or c.can_commentary)
  and (not p_grant.can_translation or c.can_translation))
  and exists(select 1 from private.mcp_controls c where c.singleton and c.enabled and c.resource_url=p_grant.resource_url and (p_grant.client_external_id is null or (c.cimd_enabled and c.cimd_epoch=p_grant.cimd_epoch)))
  and private.mcp_actor_allowed(p_grant.actor_id)
  and (p_grant.project_id is null or private.mcp_project_permission(p_grant.project_id,p_grant.actor_id,null))
$$;

-- Actor-only project selection. This deliberately exposes only the ID and
-- title of a currently editable private project, not manuscript contents,
-- collaborator identities, project metadata, unpublished drafts or a grant.
create function private.mcp_project_selector_actor() returns uuid language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid(); session_text text:=auth.jwt()->>'session_id';
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','true')<>'false' or
 session_text is null or session_text!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 or not coalesce(private.community_actor_allowed(),false) or not private.mcp_actor_allowed(actor)
 or not exists(select 1 from private.mcp_controls where singleton and enabled and drafts_enabled)
 then return null;end if;
 if not exists(select 1 from auth.sessions where id=session_text::uuid and user_id=actor) then return null;end if;
 return actor;
end$$;

create function public.mcp_my_consent_projects(p_commentary boolean,p_translation boolean,p_after bigint default null,p_limit integer default 24)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=private.mcp_project_selector_actor(); result jsonb;
begin
 if actor is null or p_commentary is null or p_translation is null or not(p_commentary or p_translation)
 or (p_after is not null and p_after<=0) or p_limit is null or p_limit not between 1 and 50 then return null;end if;
 with eligible as (
  select p.id,coalesce(nullif(left(btrim(regexp_replace(p.title,'[[:cntrl:]]','','g')),200),''),'Untitled project') title
  from public.project_members m join public.projects p on p.id=m.project_id
  where m.user_id=actor and (p_after is null or p.id>p_after)
  and private.mcp_project_permission(p.id,actor,null)
  and (not p_commentary or private.mcp_project_permission(p.id,actor,'commentary'))
  and (not p_translation or private.mcp_project_permission(p.id,actor,'translation'))
  order by p.id limit p_limit+1
 ), page as (select * from eligible order by id limit p_limit)
 select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title) order by id),'[]'::jsonb),
 'nextId',case when (select count(*) from eligible)>p_limit then max(id) else null end) into result from page;
 return result;
end$$;

create function public.mcp_my_consent_project(p_project bigint,p_commentary boolean,p_translation boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=private.mcp_project_selector_actor();
begin
 if actor is null or p_project is null or p_project<=0 or p_commentary is null or p_translation is null or not(p_commentary or p_translation)
 or not private.mcp_project_permission(p_project,actor,null)
 or (p_commentary and not private.mcp_project_permission(p_project,actor,'commentary'))
 or (p_translation and not private.mcp_project_permission(p_project,actor,'translation')) then return null;end if;
 return (select jsonb_build_object('id',id,'title',coalesce(nullif(left(btrim(regexp_replace(title,'[[:cntrl:]]','','g')),200),''),'Untitled project')) from public.projects where id=p_project);
end$$;

-- Explicit consent core. Only a current, signed-in user may create a
-- one-use code grant for an enabled static client and exact registered URI.
-- The future website consent POST must bind a server-protected intent,
-- enforce same-origin CSRF, then generate a high-entropy code and pass only
-- its hash. No redirect is performed by SQL; untrusted raw state is never stored.
create function private.mcp_authorize_code(p_client uuid,p_redirect text,p_resource text,p_project bigint,p_read boolean,p_commentary boolean,p_translation boolean,p_challenge text,p_code_hash text,p_confirmed boolean,p_external text default null,p_document_hash text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c private.mcp_clients%rowtype; g uuid; settings private.mcp_controls%rowtype;
begin
 if not coalesce(p_confirmed,false) or not coalesce(private.community_actor_allowed(),false)
  or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not private.mcp_actor_allowed(actor)
 then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 if p_read is null or p_commentary is null or p_translation is null or not(p_read or p_commentary or p_translation)
  or (p_project is null and (p_commentary or p_translation)) or p_challenge is null or p_challenge!~'^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'
  or p_code_hash is null or p_code_hash!~'^sha256:[a-f0-9]{64}$'
  or p_redirect is null or char_length(p_redirect)>2048 or p_redirect!~'^https://[a-zA-Z0-9.-]+(:[0-9]+)?/[^#[:space:]]*$'
 then raise exception 'Invalid connector consent' using errcode='22023';end if;
 select * into settings from private.mcp_controls where singleton and enabled for share;
 if settings.singleton is null or p_resource is distinct from settings.resource_url or (p_external is not null and not settings.cimd_enabled) or ((p_commentary or p_translation) and not settings.drafts_enabled)
 then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 select * into c from private.mcp_clients where id=p_client and enabled for share;
 if c.id is null or c.external_client_id is distinct from p_external or c.document_hash is distinct from p_document_hash or not(p_redirect=any(c.redirect_uris))
 or (p_read and not c.can_read) or (p_commentary and not c.can_commentary) or (p_translation and not c.can_translation) then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:mcp-consent:'||actor,0));
 if p_project is not null then
  perform 1 from public.projects where id=p_project for update;
  perform 1 from public.project_members where project_id=p_project and user_id=actor for share;
  if not found then raise exception 'Connector consent unavailable' using errcode='42501';end if;
  perform 1 from private.project_publications where project_id=p_project for share;
  if not private.mcp_project_permission(p_project,actor,null) or (p_commentary and not private.mcp_project_permission(p_project,actor,'commentary'))
   or (p_translation and not private.mcp_project_permission(p_project,actor,'translation')) then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 end if;
 perform 1 from auth.users where id=actor for share;
 if not private.mcp_actor_allowed(actor) then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 if (select count(*) from private.mcp_grants where actor_id=actor and granted_at>now()-interval '24 hours')>=10
  or (select count(*) from private.mcp_grants where actor_id=actor and revoked_at is null and expires_at>now())>=20
 then raise exception 'Connector grant limit reached' using errcode='54000';end if;
 insert into private.mcp_grants(actor_id,project_id,client_id,client_policy_version,client_external_id,client_document_hash,cimd_epoch,client_label,resource_url,can_read,can_commentary,can_translation,expires_at)
 values(actor,p_project,c.id,c.policy_version,c.external_client_id,c.document_hash,case when c.external_client_id is not null then settings.cimd_epoch end,c.display_label,settings.resource_url,p_read,p_commentary,p_translation,now()+interval '30 days') returning id into g;
 insert into private.mcp_oauth_codes(code_hash,grant_id,redirect_uri,challenge,expires_at)
 values(p_code_hash,g,p_redirect,p_challenge,now()+interval '5 minutes');
 return g;
end$$;

-- Short-lived, service-issued consent receipts. Never store the signed
-- envelope, OAuth state, raw token, client secret, or external conversation.
-- The public signed-in RPC cannot choose or change the registered inputs.
create table private.mcp_consent_intents(
 intent_hash text primary key check(intent_hash~'^sha256:[a-f0-9]{64}$'),
 actor_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null,
 client_id uuid not null references private.mcp_clients(id) on delete cascade,
 client_policy_version uuid not null,
 client_external_id text,client_document_hash text,cimd_epoch uuid,
 check((client_external_id is null)=(cimd_epoch is null)),
 client_label text not null,
 redirect_uri text not null,
 resource_url text not null,
 project_id bigint references public.projects(id) on delete cascade,
 can_read boolean not null,can_commentary boolean not null,can_translation boolean not null,
 challenge text not null check(challenge~'^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'),
 issued_at timestamptz not null default now(),
 expires_at timestamptz not null,consumed_at timestamptz,
 check(expires_at>issued_at and expires_at-issued_at<=interval '5 minutes'),
 check(can_read or can_commentary or can_translation),
 check((project_id is not null)=(can_commentary or can_translation))
);
create index mcp_consent_intents_actor_idx on private.mcp_consent_intents(actor_id,expires_at);
create index mcp_consent_intents_expiry_idx on private.mcp_consent_intents(expires_at);
create index mcp_consent_intents_project_idx on private.mcp_consent_intents(project_id);
create index mcp_consent_intents_client_idx on private.mcp_consent_intents(client_id);
alter table private.mcp_consent_intents enable row level security;
revoke all on private.mcp_consent_intents from public,anon,authenticated,service_role,drashx_mcp_executor;

-- A separate cheap global envelope budget for each fixed OAuth endpoint,
-- reserved by the future service route before parsing untrusted requests.
-- Do not retain IP addresses, request bodies, code/refresh hashes or state.
create table private.mcp_oauth_rate(
 endpoint text not null check(endpoint in ('authorize','consent','token')),
 minute timestamptz not null,attempts integer not null check(attempts between 1 and 120),
 primary key(endpoint,minute)
);
create index mcp_oauth_rate_minute_idx on private.mcp_oauth_rate(minute);
alter table private.mcp_oauth_rate enable row level security;
revoke all on private.mcp_oauth_rate from public,anon,authenticated,service_role,drashx_mcp_executor;
create function public.mcp_oauth_attempt(p_endpoint text) returns boolean
language plpgsql security definer set search_path='' as $$
declare bucket timestamptz:=date_trunc('minute',now());
begin
 if p_endpoint is null or p_endpoint not in ('authorize','consent','token') then return false;end if;
 perform 1 from private.mcp_controls where singleton and enabled for share;
 if not found then return false;end if;
 insert into private.mcp_oauth_rate(endpoint,minute,attempts) values(p_endpoint,bucket,1)
 on conflict(endpoint,minute) do update set attempts=private.mcp_oauth_rate.attempts+1 where private.mcp_oauth_rate.attempts<120;
 if not found then return false;end if;
 delete from private.mcp_oauth_rate where minute<bucket-interval '1 hour';
 return true;
end$$;

create function public.mcp_register_consent_intent(p_hash text,p_actor uuid,p_session uuid,p_client uuid,p_client_label text,p_redirect text,p_resource text,p_project bigint,
 p_read boolean,p_commentary boolean,p_translation boolean,p_challenge text,p_expires timestamptz,p_external text default null,p_document_hash text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare c private.mcp_clients%rowtype; settings private.mcp_controls%rowtype;
begin
 if p_hash is null or p_hash!~'^sha256:[a-f0-9]{64}$' or p_actor is null or p_session is null or p_client is null or
 p_read is null or p_commentary is null or p_translation is null or not(p_read or p_commentary or p_translation)
 or ((p_project is not null)<>(p_commentary or p_translation)) or p_challenge is null or p_challenge!~'^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'
 or p_expires is null or p_expires<=now() or p_redirect is null or char_length(p_redirect)>2048 or p_redirect!~'^https://[a-zA-Z0-9.-]+(:[0-9]+)?/[^#[:space:]]*$'
 then return false;end if;
 select * into settings from private.mcp_controls where singleton and enabled for share;
 if settings.singleton is null or p_resource is distinct from settings.resource_url or (p_external is not null and not settings.cimd_enabled) or ((p_commentary or p_translation) and not settings.drafts_enabled) then return false;end if;
 select * into c from private.mcp_clients where id=p_client and enabled for share;
 if c.id is null or c.external_client_id is distinct from p_external or c.document_hash is distinct from p_document_hash or p_client_label is distinct from c.display_label or not(p_redirect=any(c.redirect_uris))
 or (p_read and not c.can_read) or (p_commentary and not c.can_commentary) or (p_translation and not c.can_translation) then return false;end if;
 perform 1 from auth.sessions where id=p_session and user_id=p_actor for share;
 if not found or not private.mcp_actor_allowed(p_actor) then return false;end if;
 if p_project is not null and (not private.mcp_project_permission(p_project,p_actor,null) or
 (p_commentary and not private.mcp_project_permission(p_project,p_actor,'commentary')) or
 (p_translation and not private.mcp_project_permission(p_project,p_actor,'translation'))) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:mcp-intent:'||p_actor,0));
 delete from private.mcp_consent_intents where expires_at<now()-interval '1 hour';
 -- Keep consumed receipts briefly as tombstones; repeated confirmations
 -- cannot free the per-actor issuance cap or reuse an identical digest.
 if (select count(*) from private.mcp_consent_intents where actor_id=p_actor and expires_at>now())>=12 then return false;end if;
 insert into private.mcp_consent_intents(intent_hash,actor_id,session_id,client_id,client_policy_version,client_external_id,client_document_hash,cimd_epoch,client_label,redirect_uri,resource_url,project_id,
 can_read,can_commentary,can_translation,challenge,expires_at)
 values(p_hash,p_actor,p_session,p_client,c.policy_version,c.external_client_id,c.document_hash,case when c.external_client_id is not null then settings.cimd_epoch end,c.display_label,p_redirect,p_resource,p_project,p_read,p_commentary,p_translation,p_challenge,least(p_expires,now()+interval '5 minutes'))
 on conflict(intent_hash) do nothing;
 return found;
end$$;

-- Session-bound authenticated completion; ignore all request fields except
-- the service-issued intent digest, explicit decision and generated code hash.
-- Consume and issue atomically, with all original role/legal/current-control
-- checks inside the private issuer. A second request waits and then fails.
create function public.mcp_complete_consent_intent(p_hash text,p_code_hash text,p_confirmed boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); session_text text:=auth.jwt()->>'session_id'; i private.mcp_consent_intents%rowtype; g uuid; settings private.mcp_controls%rowtype;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' or not coalesce(p_confirmed,false) or
 session_text is null or session_text!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 or p_hash is null or p_hash!~'^sha256:[a-f0-9]{64}$' or p_code_hash is null or p_code_hash!~'^sha256:[a-f0-9]{64}$'
 then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 select * into settings from private.mcp_controls where singleton and enabled for share;
 if settings.singleton is null then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 perform 1 from auth.sessions where id=session_text::uuid and user_id=actor for share;
 if not found then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 select * into i from private.mcp_consent_intents where intent_hash=p_hash and actor_id=actor and session_id=session_text::uuid
 and expires_at>now() and consumed_at is null for update;
 if i.intent_hash is null or i.expires_at<=clock_timestamp() or i.resource_url is distinct from settings.resource_url
  or (i.client_external_id is not null and (not settings.cimd_enabled or i.cimd_epoch is distinct from settings.cimd_epoch)) then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 perform 1 from private.mcp_clients where id=i.client_id and display_label=i.client_label and policy_version=i.client_policy_version and external_client_id is not distinct from i.client_external_id and document_hash is not distinct from i.client_document_hash and enabled for share;
 if not found then raise exception 'Connector consent unavailable' using errcode='42501';end if;
 update private.mcp_consent_intents set consumed_at=now() where intent_hash=i.intent_hash;
 g:=private.mcp_authorize_code(i.client_id,i.redirect_uri,i.resource_url,i.project_id,i.can_read,i.can_commentary,i.can_translation,i.challenge,p_code_hash,true,i.client_external_id,i.client_document_hash);
 return g;
end$$;

create function public.mcp_deny_consent_intent(p_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); session_text text:=auth.jwt()->>'session_id';
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' or session_text is null or
 session_text!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or p_hash is null or p_hash!~'^sha256:[a-f0-9]{64}$'
 then return false;end if;
 perform 1 from auth.sessions where id=session_text::uuid and user_id=actor for share;
 if not found then return false;end if;
 update private.mcp_consent_intents set consumed_at=now() where intent_hash=p_hash and actor_id=actor and session_id=session_text::uuid
 and expires_at>clock_timestamp() and consumed_at is null;
 return found;
end$$;

-- Service-only token exchange receives a SHA-256 challenge calculated from
-- the actual RFC7636 verifier by the future HTTPS token route, never from
-- a caller-provided challenge field. Raw code/access/refresh values never
-- enter the database. Consumed code or refresh replay revokes the grant
-- when all binding checks match; return a status so revocation commits.
create function private.mcp_token_result(g private.mcp_grants,p_access text,p_refresh text) returns jsonb
language plpgsql set search_path='' as $$
declare effective_scope text; can_draft boolean; c boolean; t boolean;
begin
 select drafts_enabled into can_draft from private.mcp_controls where singleton;
 c:=coalesce(can_draft and g.can_commentary and private.mcp_project_permission(g.project_id,g.actor_id,'commentary'),false);
 t:=coalesce(can_draft and g.can_translation and private.mcp_project_permission(g.project_id,g.actor_id,'translation'),false);
 effective_scope:=concat_ws(' ',case when g.can_read then 'scripture:read' end,case when c then 'draft:commentary' end,case when t then 'draft:translation' end);
 if effective_scope='' then return jsonb_build_object('status','invalid_grant');end if;
 delete from private.mcp_resource_tokens where grant_id=g.id and expires_at<now()-interval '1 hour';
 insert into private.mcp_resource_tokens(token_hash,grant_id,can_read,can_commentary,can_translation,expires_at) values(p_access,g.id,g.can_read,c,t,least(g.expires_at,now()+interval '15 minutes'));
 insert into private.mcp_refresh_tokens(refresh_hash,grant_id,expires_at) values(p_refresh,g.id,g.expires_at);
 return jsonb_build_object('status','issued','expiresIn',floor(extract(epoch from least(g.expires_at,now()+interval '15 minutes')-now()))::int,'scope',effective_scope);
end$$;
create function public.mcp_exchange_code(p_code_hash text,p_client uuid,p_redirect text,p_resource text,p_verified_challenge text,p_access_hash text,p_refresh_hash text,p_external text default null,p_document_hash text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.mcp_oauth_codes%rowtype; g private.mcp_grants%rowtype;
begin
 if not exists(select 1 from private.mcp_controls where singleton and enabled) or p_code_hash is null or p_code_hash!~'^sha256:[a-f0-9]{64}$'
  or p_access_hash is null or p_access_hash!~'^sha256:[a-f0-9]{64}$' or p_refresh_hash is null or p_refresh_hash!~'^sha256:[a-f0-9]{64}$'
  or p_access_hash in(p_code_hash,p_refresh_hash) or p_refresh_hash=p_code_hash
 then return jsonb_build_object('status','invalid_grant');end if;
 perform 1 from private.mcp_controls where singleton and enabled and (p_external is null or cimd_enabled) for share;
 if not found then return jsonb_build_object('status','invalid_grant');end if;
 select * into c from private.mcp_oauth_codes where code_hash=p_code_hash for update;
 if c.grant_id is null then return jsonb_build_object('status','invalid_grant');end if;
 select * into g from private.mcp_grants where id=c.grant_id for update;
 if g.client_id is distinct from p_client or g.client_external_id is distinct from p_external or g.client_document_hash is distinct from p_document_hash or g.resource_url is distinct from p_resource or c.redirect_uri is distinct from p_redirect
  or c.challenge is distinct from p_verified_challenge
 then return jsonb_build_object('status','invalid_grant');end if;
 perform 1 from private.mcp_clients where id=p_client and enabled and external_client_id is not distinct from p_external and document_hash is not distinct from p_document_hash
 and policy_version=g.client_policy_version and p_redirect=any(redirect_uris) for share;
 if not found then return jsonb_build_object('status','invalid_grant');end if;
 if g.client_external_id is not null and not exists(select 1 from private.mcp_controls where singleton and cimd_enabled and cimd_epoch=g.cimd_epoch) then return jsonb_build_object('status','invalid_grant');end if;
 if c.consumed_at is not null then
  update private.mcp_grants set revoked_at=coalesce(revoked_at,now()) where id=g.id;
  return jsonb_build_object('status','invalid_grant');end if;
 if c.expires_at<=now() or g.expires_at<=now()+interval '1 second' or not coalesce(private.mcp_grant_current(g),false) then return jsonb_build_object('status','invalid_grant');end if;
 update private.mcp_oauth_codes set consumed_at=now() where code_hash=p_code_hash;
 return private.mcp_token_result(g,p_access_hash,p_refresh_hash);
end$$;
create function public.mcp_rotate_refresh(p_refresh_hash text,p_client uuid,p_resource text,p_new_access_hash text,p_new_refresh_hash text,p_external text default null,p_document_hash text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.mcp_refresh_tokens%rowtype;g private.mcp_grants%rowtype;
begin
 if not exists(select 1 from private.mcp_controls where singleton and enabled) or p_refresh_hash is null or p_refresh_hash!~'^sha256:[a-f0-9]{64}$'
  or p_new_access_hash is null or p_new_access_hash!~'^sha256:[a-f0-9]{64}$' or p_new_refresh_hash is null or p_new_refresh_hash!~'^sha256:[a-f0-9]{64}$'
  or p_new_access_hash in(p_refresh_hash,p_new_refresh_hash) or p_new_refresh_hash=p_refresh_hash
 then return jsonb_build_object('status','invalid_grant');end if;
 perform 1 from private.mcp_controls where singleton and enabled and (p_external is null or cimd_enabled) for share;
 if not found then return jsonb_build_object('status','invalid_grant');end if;
 select * into r from private.mcp_refresh_tokens where refresh_hash=p_refresh_hash for update;
 if r.grant_id is null then return jsonb_build_object('status','invalid_grant');end if;
 select * into g from private.mcp_grants where id=r.grant_id for update;
 if g.client_id is distinct from p_client or g.client_external_id is distinct from p_external or g.client_document_hash is distinct from p_document_hash or g.resource_url is distinct from p_resource then return jsonb_build_object('status','invalid_grant');end if;
 perform 1 from private.mcp_clients where id=p_client and enabled and external_client_id is not distinct from p_external and document_hash is not distinct from p_document_hash and policy_version=g.client_policy_version for share;
 if not found then return jsonb_build_object('status','invalid_grant');end if;
 if g.client_external_id is not null and not exists(select 1 from private.mcp_controls where singleton and cimd_enabled and cimd_epoch=g.cimd_epoch) then return jsonb_build_object('status','invalid_grant');end if;
 if r.used_at is not null then
  update private.mcp_grants set revoked_at=coalesce(revoked_at,now()) where id=g.id;
  return jsonb_build_object('status','invalid_grant');end if;
 if r.expires_at<=now() or g.expires_at<=now()+interval '1 second' or not coalesce(private.mcp_grant_current(g),false) then return jsonb_build_object('status','invalid_grant');end if;
 if (select count(*) from private.mcp_refresh_tokens where grant_id=g.id and issued_at>now()-interval '1 minute')>=4
  or (select count(*) from private.mcp_refresh_tokens where grant_id=g.id)>=3000 then return jsonb_build_object('status','temporarily_unavailable');end if;
 update private.mcp_refresh_tokens set used_at=now() where refresh_hash=p_refresh_hash;
 return private.mcp_token_result(g,p_new_access_hash,p_new_refresh_hash);
end$$;

-- Service-only metadata response; no user details, token hash, or project name.
create function public.mcp_resource_scope(p_token_hash text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare g private.mcp_grants%rowtype; tok private.mcp_resource_tokens%rowtype; enabled boolean; drafts boolean;
begin
 select c.enabled,c.drafts_enabled into enabled,drafts from private.mcp_controls c where singleton;
 if not coalesce(enabled,false) or p_token_hash is null or p_token_hash!~'^sha256:[a-f0-9]{64}$' then return null;end if;
 select * into tok from private.mcp_resource_tokens t where t.token_hash=p_token_hash and t.revoked_at is null and t.expires_at>now();
 select * into g from private.mcp_grants x where x.id=tok.grant_id;
 if not coalesce(private.mcp_grant_current(g),false) then return null;end if;
 return jsonb_build_object('projectId',g.project_id,'canRead',g.can_read and tok.can_read,
  'canCommentary',coalesce(drafts and tok.can_commentary and g.can_commentary and private.mcp_project_permission(g.project_id,g.actor_id,'commentary'),false),
  'canTranslation',coalesce(drafts and tok.can_translation and g.can_translation and private.mcp_project_permission(g.project_id,g.actor_id,'translation'),false));
end$$;

-- Single atomic rate + current-scope RPC for the unmounted resource gateway.
-- Invalid/expired grants count only against the global bucket. No per-token
-- row is created for untrusted input. No exact counters leave this function.
create function public.mcp_rate_scope(p_token_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare bucket timestamptz:=date_trunc('minute',now()); scope_json jsonb; actor uuid;
begin
 if not exists(select 1 from private.mcp_controls where singleton and enabled) or p_token_hash is null or p_token_hash!~'^sha256:[a-f0-9]{64}$'
 then return jsonb_build_object('status','unauthorized');end if;
 perform 1 from private.mcp_controls where singleton and enabled for share;
 if not found then return jsonb_build_object('status','unauthorized');end if;
 insert into private.mcp_global_rate(minute,attempts) values(bucket,1) on conflict(minute) do update
  set attempts=private.mcp_global_rate.attempts+1 where private.mcp_global_rate.attempts<120;
 if not found then return jsonb_build_object('status','limited');end if;
 delete from private.mcp_global_rate where minute<bucket-interval '1 hour';
 delete from private.mcp_actor_rate where minute<bucket-interval '1 hour';
 scope_json:=public.mcp_resource_scope(p_token_hash);
 if scope_json is null or not (coalesce((scope_json->>'canRead')::boolean,false) or coalesce((scope_json->>'canCommentary')::boolean,false) or coalesce((scope_json->>'canTranslation')::boolean,false))
 then return jsonb_build_object('status','unauthorized');end if;
 select g.actor_id into actor from private.mcp_resource_tokens t join private.mcp_grants g on g.id=t.grant_id
  where t.token_hash=p_token_hash and t.revoked_at is null and t.expires_at>now() and g.revoked_at is null and g.expires_at>now();
 if actor is null then return jsonb_build_object('status','unauthorized');end if;
 insert into private.mcp_actor_rate(actor_id,minute,attempts) values(actor,bucket,1) on conflict(actor_id,minute) do update
  set attempts=private.mcp_actor_rate.attempts+1 where private.mcp_actor_rate.attempts<30;
 if not found then return jsonb_build_object('status','limited');end if;
 return jsonb_build_object('status','allowed','scope',scope_json);
end$$;

-- Exact immutable intake. The resource token hash selects the consented actor
-- and project; no caller-supplied actor/client identity is accepted. Writes go
-- only to the private inbox, never commentaries/translations/public shares.
create function public.mcp_store_draft(p_token_hash text,p_project bigint,p_request uuid,p_kind text,p_source_osis text,p_source_hash text,p_title text,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g private.mcp_grants%rowtype; tok private.mcp_resource_tokens%rowtype; prior private.mcp_draft_inbox%rowtype;
 w public.works%rowtype; source_original text; s_slug text; v_id bigint; w_id bigint; fingerprint text; utc_day timestamptz;
begin
 if p_token_hash is null or p_token_hash!~'^sha256:[a-f0-9]{64}$'
  or not exists(select 1 from private.mcp_controls where singleton and enabled and drafts_enabled)
 then raise exception 'Connector unavailable' using errcode='42501';end if;
 if p_project is null or p_project not between 1 and 9007199254740991 or p_request is null
  or p_request::text!~'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  or p_kind is null or p_kind not in ('commentary','translation')
  or p_source_osis is null or p_source_osis!~'^[1-4]?[A-Za-z][A-Za-z0-9]{0,15}\.[1-9][0-9]{0,2}\.[1-9][0-9]{0,2}$'
  or p_source_hash is null or p_source_hash!~'^sha256:[a-f0-9]{64}$'
  or p_body is null or char_length(p_body)>8000 or p_body!~'[^[:space:]]' or p_body~'\{\{fn:[0-9]+\}\}'
  or p_title is null or char_length(p_title)>200 or btrim(p_title)<>p_title or (p_kind='translation' and p_title<>'')
 then raise exception 'Invalid draft' using errcode='22023';end if;
 perform 1 from private.mcp_controls where singleton and enabled and drafts_enabled for share;
 if not found then raise exception 'Connector unavailable' using errcode='42501';end if;
 select * into tok from private.mcp_resource_tokens where token_hash=p_token_hash and revoked_at is null and expires_at>now() for share;
 if tok.grant_id is null then raise exception 'Connector unavailable' using errcode='42501';end if;
 select * into g from private.mcp_grants where id=tok.grant_id for share;
 if not coalesce(private.mcp_grant_current(g),false) or g.project_id is distinct from p_project
  or not coalesce(case when p_kind='commentary' then g.can_commentary and tok.can_commentary else g.can_translation and tok.can_translation end,false)
 then raise exception 'Connector unavailable' using errcode='42501';end if;
 perform 1 from private.mcp_clients where id=g.client_id and enabled and external_client_id is not distinct from g.client_external_id and document_hash is not distinct from g.client_document_hash and policy_version=g.client_policy_version for share;
 if not found then raise exception 'Connector unavailable' using errcode='42501';end if;
 -- Serialize the actor's attempts across grants/projects. Check actual scope
 -- after authority rows are locked; revocation blocks subsequent drafts.
 perform pg_advisory_xact_lock(hashtextextended('drashx:mcp-draft:'||g.actor_id,0));
 perform 1 from public.projects where id=p_project for update;
 perform 1 from public.project_members where project_id=p_project and user_id=g.actor_id for share;
 if not found then raise exception 'Connector unavailable' using errcode='42501';end if;
 perform 1 from auth.users where id=g.actor_id for share;
 perform 1 from private.project_publications where project_id=p_project for share;
 if not coalesce(private.mcp_grant_current(g),false) or not coalesce(private.mcp_project_permission(p_project,g.actor_id,p_kind),false)
 then raise exception 'Connector unavailable' using errcode='42501';end if;
 -- A request must match existing canonical original AND licensed allowlisted
 -- corpus. Never retrieve user content or synthesize missing source material.
 select v.id,v.original_text,b.work_id into v_id,source_original,w_id
 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
 join public.works wk on wk.id=b.work_id
 where v.osis_id=p_source_osis and v.number>0 and v.suffix='' and not v.omitted_in_base
 and ((wk.slug='tanakh' and b.osis_code in ('Gen','Exod','Lev','Num','Deut','Josh','Judg','1Sam','2Sam','1Kgs','2Kgs','Isa','Jer','Ezek','Hos','Joel','Amos','Obad','Jonah','Mic','Nah','Hab','Zeph','Hag','Zech','Mal','Ps','Prov','Job','Song','Ruth','Lam','Eccl','Esth','Dan','Ezra','Neh','1Chr','2Chr'))
  or (wk.slug='nt' and b.osis_code in ('Matt','Mark','Luke','John','Acts','Rom','1Cor','2Cor','Gal','Eph','Phil','Col','1Thess','2Thess','1Tim','2Tim','Titus','Phlm','Heb','Jas','1Pet','2Pet','1John','2John','3John','Jude','Rev'))) for share of v;
 if v_id is null or private.mcp_digest(source_original) is distinct from p_source_hash then raise exception 'Source unavailable or changed' using errcode='22023';end if;
 select * into w from public.works where id=w_id and slug in ('tanakh','nt') and license='cc-by-4.0' for share;
 if w.id is null or w.source_url!~'^https://' or w.attribution!~'[^[:space:]]' then raise exception 'Source unavailable' using errcode='22023';end if;
 if p_kind='translation' then
  perform 1 from private.editable_translations where work_slug=w.slug for share;
  s_slug:=private.editable_translation(w.slug);
  perform 1 from public.translations t where t.slug=s_slug and t.license~* '^(public[- ]domain|cc[- ]by[- ][0-9.]+)( .*)?$'
   and t.license!~* '(^|[^a-z])(nd|nc)([^a-z]|$)' for share;
  if not found then raise exception 'Translation drafting unavailable' using errcode='42501';end if;
 end if;
 fingerprint:=private.mcp_digest(jsonb_build_array(p_project,p_kind,p_source_osis,p_source_hash,p_title,p_body)::text);
 select * into prior from private.mcp_draft_inbox where actor_id=g.actor_id and request_id=p_request;
 if found then
  if prior.project_id<>p_project or prior.client_id<>g.client_id or prior.request_digest<>fingerprint then
   raise exception 'Draft request already used' using errcode='40001';end if;
  return jsonb_build_object('draftId',prior.id,'requestId',prior.request_id,'status',case when prior.removed_at is null then 'unverified_draft' else 'removed' end);
 end if;
 utc_day:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
 if (select count(*) from private.mcp_draft_inbox where actor_id=g.actor_id and created_at>=utc_day)>=20
  or (select count(*) from private.mcp_draft_inbox where actor_id=g.actor_id and removed_at is null)>=100
 then raise exception 'Draft limit reached' using errcode='54000';end if;
 insert into private.mcp_draft_inbox(actor_id,project_id,grant_id,client_id,client_label,request_id,kind,source_osis,source_text_hash,
  source_work,source_url,source_credit,source_license,request_digest,title,body)
 values(g.actor_id,p_project,g.id,g.client_id,g.client_label,p_request,p_kind,p_source_osis,p_source_hash,w.slug,w.source_url,w.attribution,w.license,fingerprint,p_title,p_body)
 returning * into prior;
 return jsonb_build_object('draftId',prior.id,'requestId',prior.request_id,'status','unverified_draft');
end$$;

-- Signed-in author can inspect their private draft inbox and remove their
-- own content even with controls off or project access revoked. Application
-- to a live editor is a separate explicit reviewed action, not in this slice.
create function public.my_mcp_drafts(p_project bigint,p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or
  not exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
 then raise exception 'Not available' using errcode='42501';end if;
 if p_project is null or p_project<1 or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'Invalid page' using errcode='22023';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'status','unverified_draft','clientLabel',r.client_label,
  'sourceOsis',r.source_osis,'sourceTextHash',r.source_text_hash,'sourceUrl',r.source_url,'sourceCredit',r.source_credit,'sourceLicense',r.source_license,
  'title',r.title,'body',r.body,'createdAt',r.created_at,
  'canReview',private.mcp_actor_allowed(auth.uid()) and private.mcp_project_permission(r.project_id,auth.uid(),r.kind))
  order by r.created_at desc,r.id desc),'[]'::jsonb)
  from(select * from private.mcp_draft_inbox where actor_id=auth.uid() and project_id=p_project and removed_at is null order by created_at desc,id desc offset p_offset limit p_limit)r);
end$$;
create function public.remove_my_mcp_draft(p_draft uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or
  not exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
 then raise exception 'Not available' using errcode='42501';end if;
 -- Retain only a receipt/tombstone, not content, to prevent stale retries
 -- resurrecting an explicitly removed draft. Cascades on account/project removal.
 update private.mcp_draft_inbox set removed_at=coalesce(removed_at,now()),body=null,title=null,client_label=null,source_osis=null,source_text_hash=null,source_work=null,source_url=null,source_credit=null,source_license=null where id=p_draft and actor_id=auth.uid();
 return found;
end$$;
create function public.my_mcp_grants() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or
  not exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
 then raise exception 'Not available' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'projectId',g.project_id,'clientLabel',g.client_label,
  'canRead',g.can_read,'canCommentary',g.can_commentary,'canTranslation',g.can_translation,'grantedAt',g.granted_at,'expiresAt',g.expires_at,'revokedAt',g.revoked_at,
  'clientPolicyCurrent',exists(select 1 from private.mcp_clients c where c.id=g.client_id and c.enabled and c.external_client_id is not distinct from g.client_external_id and c.document_hash is not distinct from g.client_document_hash
   and c.policy_version=g.client_policy_version and c.display_label=g.client_label and (not g.can_read or c.can_read)
   and (not g.can_commentary or c.can_commentary) and (not g.can_translation or c.can_translation))
   and (g.client_external_id is null or exists(select 1 from private.mcp_controls c where c.singleton and c.enabled and c.cimd_enabled and c.cimd_epoch=g.cimd_epoch and c.resource_url=g.resource_url)))
  order by g.granted_at desc,g.id desc),'[]'::jsonb) from(select * from private.mcp_grants where actor_id=auth.uid() order by granted_at desc,id desc limit 100)g);
end$$;
create function public.revoke_my_mcp_grant(p_grant uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or
  not exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
 then raise exception 'Not available' using errcode='42501';end if;
 update private.mcp_grants set revoked_at=coalesce(revoked_at,now()) where id=p_grant and actor_id=auth.uid();
 return found;
end$$;

revoke all on function private.mcp_project_selector_actor(),public.mcp_my_consent_projects(boolean,boolean,bigint,integer),public.mcp_my_consent_project(bigint,boolean,boolean),private.mcp_actor_allowed(uuid),private.mcp_project_permission(bigint,uuid,text),private.mcp_digest(text),private.mcp_grant_current(private.mcp_grants),
 private.mcp_token_result(private.mcp_grants,text,text),private.mcp_authorize_code(uuid,text,text,bigint,boolean,boolean,boolean,text,text,boolean,text,text),
 public.mcp_register_consent_intent(text,uuid,uuid,uuid,text,text,text,bigint,boolean,boolean,boolean,text,timestamptz,text,text),public.mcp_complete_consent_intent(text,text,boolean),public.mcp_deny_consent_intent(text),public.mcp_oauth_attempt(text),public.mcp_exchange_code(text,uuid,text,text,text,text,text,text,text),public.mcp_rotate_refresh(text,uuid,text,text,text,text,text),
 public.mcp_resource_scope(text),public.mcp_rate_scope(text),public.mcp_store_draft(text,bigint,uuid,text,text,text,text,text),public.my_mcp_drafts(bigint,integer,integer),
 public.remove_my_mcp_draft(uuid),public.my_mcp_grants(),public.revoke_my_mcp_grant(uuid) from public,anon,authenticated,service_role,drashx_mcp_executor;
grant execute on function public.mcp_register_consent_intent(text,uuid,uuid,uuid,text,text,text,bigint,boolean,boolean,boolean,text,timestamptz,text,text),public.mcp_oauth_attempt(text),public.mcp_exchange_code(text,uuid,text,text,text,text,text,text,text),public.mcp_rotate_refresh(text,uuid,text,text,text,text,text),public.mcp_resource_scope(text),public.mcp_rate_scope(text),public.mcp_store_draft(text,bigint,uuid,text,text,text,text,text) to drashx_mcp_executor;
grant execute on function public.mcp_my_consent_projects(boolean,boolean,bigint,integer),public.mcp_my_consent_project(bigint,boolean,boolean),public.mcp_complete_consent_intent(text,text,boolean),public.mcp_deny_consent_intent(text),public.my_mcp_drafts(bigint,integer,integer),public.remove_my_mcp_draft(uuid),
 public.my_mcp_grants(),public.revoke_my_mcp_grant(uuid) to authenticated;
commit;
