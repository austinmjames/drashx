-- #374 canonical private username registry. No account identity fields,
-- publication/search settings or project memberships are changed.
begin;
create table private.username_reservations(
 handle text primary key check(handle ~ '^[a-z][a-z0-9-]{2,29}$'),
 user_id uuid not null references auth.users(id) on delete cascade,
 was_public boolean not null default false,
 unique(handle,user_id)
);
create table private.usernames(
 user_id uuid primary key references auth.users(id) on delete cascade,
 handle text not null unique,
 has_claimed boolean not null default false,
 changed_at timestamptz,
 foreign key(handle,user_id) references private.username_reservations(handle,user_id) on delete cascade,
 check((has_claimed and changed_at is not null) or (not has_claimed and changed_at is null))
);
alter table private.username_reservations enable row level security;
alter table private.usernames enable row level security;
revoke all on private.username_reservations,private.usernames from public,anon,authenticated,service_role;

-- Existing public addresses take precedence over colliding unpublished
-- drafts. A unique legacy custom name is preserved and the one Free claim
-- is treated as used; absent trusted claim dates, start the cooldown now.
insert into private.username_reservations(handle,user_id,was_public)
 select handle,user_id,was_public from (
  select d.handle,d.user_id,(d.published and d.publication_consent_at is not null and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version)) was_public,row_number() over(partition by d.handle order by d.published desc,d.user_id) rn
  from public.public_profile_drafts d where d.handle is not null
 ) ranked where rn=1;
insert into private.usernames(user_id,handle,has_claimed,changed_at)
 select user_id,handle,true,now() from private.username_reservations;

create function private.ensure_username(p_user uuid) returns text
language plpgsql security definer set search_path=''
as $$ declare chosen text; reserved text; begin
 if p_user is null then raise exception 'Account unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:username:'||p_user::text,0));
 select handle into chosen from private.usernames where user_id=p_user;
 if found then return chosen;end if;
 for attempt in 1..16 loop
  chosen:='member-'||left(replace(gen_random_uuid()::text,'-',''),16);
  insert into private.username_reservations(handle,user_id) values(chosen,p_user)
   on conflict(handle) do nothing returning handle into reserved;
  if reserved is not null then
   insert into private.usernames(user_id,handle) values(p_user,chosen);
   return chosen;
  end if;
 end loop;
 raise exception 'Unable to assign username' using errcode='55000';
end $$;
revoke all on function private.ensure_username(uuid) from public,anon,authenticated,service_role;
-- Idempotent allocator keeps existing custom and assigned values intact.
do $$ declare u record; begin
 for u in select id from auth.users order by id loop perform private.ensure_username(u.id);end loop;
end $$;
-- Only missing or genuinely colliding private draft names need repair.
update public.public_profile_drafts d set handle=n.handle from private.usernames n
 where d.user_id=n.user_id and d.handle is distinct from n.handle;

create function private.assign_auth_username() returns trigger
language plpgsql security definer set search_path=''
as $$ begin perform private.ensure_username(new.id);return new;end $$;
revoke all on function private.assign_auth_username() from public,anon,authenticated,service_role;
create trigger assign_auth_username after insert on auth.users
 for each row execute function private.assign_auth_username();

-- Explicit author-level entitlement boundary. Never infer an author plan
-- from project Pro, user-editable metadata, profile fields or JWT inputs.
-- The trusted billing/admin integration must populate this exact expiry
-- key on the auth user before the Pro path can be activated.
create function private.username_author_pro(p_user uuid) returns boolean
language plpgsql stable security definer set search_path=''
as $$ declare expiry text; begin
 select to_jsonb(u)->'raw_app_meta_data'->>'drashx_author_pro_until' into expiry from auth.users u where u.id=p_user;
 if expiry is null or expiry !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$' then return false;end if;
 return expiry::timestamptz>now();
 exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function private.username_author_pro(uuid) from public,anon,authenticated,service_role;

create function private.valid_new_username(p_handle text) returns boolean
language sql immutable set search_path=''
as $$ select coalesce(p_handle ~ '^[a-z][a-z0-9-]{2,29}$'
 and p_handle !~ '^member-[0-9a-f]{16}$'
 and p_handle not in ('admin','administrator','support','help','profile','people','account','settings','login','register','logout','read','projects','articles','research','review','export','api','auth','invite','pricing','about','privacy','terms','drashx','system','root','undefined','null','www'),false) $$;
revoke all on function private.valid_new_username(text) from public,anon,authenticated,service_role;

-- Atomic claim, preserving the old reservation so a different account
-- cannot capture an old profile address. Authorization comes from the
-- current private row and verified server-side entitlement.
create function private.apply_username(p_user uuid,p_handle text) returns text
language plpgsql security definer set search_path=''
as $$ declare n private.usernames%rowtype; holder uuid; begin
 perform private.ensure_username(p_user);
 select * into n from private.usernames where user_id=p_user for update;
 if p_handle is null or p_handle='' or p_handle=n.handle then return n.handle;end if;
 if not private.valid_new_username(p_handle) then raise exception 'Invalid username' using errcode='22023';end if;
 if n.has_claimed then
  if not private.username_author_pro(p_user) then raise exception 'Username change requires Pro' using errcode='42501';end if;
  if n.changed_at+interval '120 days'>now() then raise exception 'Username cooldown' using errcode='55000';end if;
 end if;
 insert into private.username_reservations(handle,user_id) values(p_handle,p_user) on conflict(handle) do nothing;
 select user_id into holder from private.username_reservations where handle=p_handle;
 if holder is distinct from p_user then raise exception 'Username unavailable' using errcode='23505';end if;
 update private.usernames set handle=p_handle,has_claimed=true,changed_at=now() where user_id=p_user;
 return p_handle;
end $$;
revoke all on function private.apply_username(uuid,text) from public,anon,authenticated,service_role;

-- Canonical claim shares the profile save transaction: a failed or stale
-- profile save can't consume a claim. No direct table bypass.
create function private.guard_profile_username() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if auth.uid() is not null and auth.uid() is distinct from new.user_id then raise exception 'Account unavailable' using errcode='42501';end if;
 new.handle:=private.apply_username(new.user_id,new.handle);
 return new;
end $$;
revoke all on function private.guard_profile_username() from public,anon,authenticated,service_role;
create trigger a_guard_profile_username before insert or update of handle on public.public_profile_drafts
 for each row execute function private.guard_profile_username();

-- Only historically public addresses redirect anonymously. A temporary
-- collaboration identifier that was never publicly visible stays private.
create function private.mark_public_username() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if new.published and new.publication_consent_at is not null and exists(
  select 1 from public.legal_acceptances a where a.user_id=new.user_id and a.slug='privacy' and a.version=new.publication_privacy_version
 ) then
  update private.username_reservations set was_public=true where user_id=new.user_id and handle=new.handle;
 end if;
 return new;
end $$;
revoke all on function private.mark_public_username() from public,anon,authenticated,service_role;
create trigger mark_public_username after insert or update of published,handle on public.public_profile_drafts
 for each row execute function private.mark_public_username();

create function public.my_username_status() returns jsonb
language sql stable security definer set search_path=''
as $$ select jsonb_build_object('handle',n.handle,'has_claimed',n.has_claimed,
 'pro',private.username_author_pro(n.user_id),
 'can_change',not n.has_claimed or (private.username_author_pro(n.user_id) and n.changed_at+interval '120 days'<=now()),
 'next_change_at',case when n.has_claimed then n.changed_at+interval '120 days' else null end)
 from private.usernames n where n.user_id=auth.uid() and auth.uid() is not null $$;
revoke all on function public.my_username_status() from public,anon,authenticated,service_role;
grant execute on function public.my_username_status() to authenticated;

-- Existing public addresses remain useful after an eligible rename, but
-- never resolve a hidden/unpublished profile or reveal account identity.
create function public.resolve_public_username_alias(p_handle text) returns text
language sql stable security definer set search_path=''
as $$ select n.handle from private.username_reservations r
 join private.usernames n on n.user_id=r.user_id
 join public.public_profile_drafts d on d.user_id=n.user_id and d.handle=n.handle
 where r.handle=p_handle and r.was_public and n.handle<>p_handle and d.published and d.publication_consent_at is not null
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version) $$;
revoke all on function public.resolve_public_username_alias(text) from public,anon,authenticated,service_role;
grant execute on function public.resolve_public_username_alias(text) to anon,authenticated;
-- Project mention and immediate reply labels are authenticated
-- collaboration identities, not anonymous public profile discovery.
-- Stable mention target UUIDs and historic prose remain untouched.
create or replace function private.review_mention_candidates(p_project bigint)
returns table(user_id uuid,label text) language sql stable security definer set search_path=''
as $$ select m.user_id,'@'||n.handle
 from public.project_members m join private.usernames n on n.user_id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
 and not private.interaction_blocked(m.user_id)
 order by 2,1 $$;
revoke all on function private.review_mention_candidates(bigint) from public,anon;
grant execute on function private.review_mention_candidates(bigint) to authenticated;
commit;
