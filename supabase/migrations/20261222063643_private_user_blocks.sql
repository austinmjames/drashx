-- #69 user blocking, dependent on the packaged Review and article mention
-- foundation. No changes to shared-project membership, manuscript reads,
-- author rights, or historical content. Default-off for new block creation.
begin;
create table private.user_block_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.user_block_controls(singleton,enabled) values(true,false);
alter table private.user_block_controls enable row level security;
revoke all on private.user_block_controls from public,anon,authenticated,service_role;
create table private.user_blocks(
 blocker_id uuid not null references auth.users(id) on delete cascade,
 blocked_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id),
 check(blocker_id<>blocked_id)
);
create index user_blocks_reverse_idx on private.user_blocks(blocked_id,blocker_id);
alter table private.user_blocks enable row level security;
revoke all on private.user_blocks from public,anon,authenticated,service_role;
-- Only a person's own outgoing rows are visible. Mutations are through
-- strictly actor-scoped RPCs; neither the other person nor a third party
-- can list incoming relationships or make changes on someone's behalf.
grant select on private.user_blocks to authenticated;
create policy user_blocks_own on private.user_blocks for select to authenticated using(blocker_id=(select auth.uid()));
create function private.block_creation_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select coalesce((select enabled from private.user_block_controls where singleton),false) $$;
revoke all on function private.block_creation_enabled() from public,anon,authenticated,service_role;

-- Private, actor-relative boolean. No arbitrary two-account probe. Existing
-- blocks remain enforced on an app/creation-gate rollback so protection is
-- not silently removed. Only the effect (unavailable interaction) can be
-- inferred by the parties; the public UI never identifies inbound blocks.
create function private.interaction_blocked(p_other uuid) returns boolean
language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and p_other is not null and p_other<>auth.uid() and exists(
 select 1 from private.user_blocks b where
 (b.blocker_id=auth.uid() and b.blocked_id=p_other) or (b.blocker_id=p_other and b.blocked_id=auth.uid())
) $$;
revoke all on function private.interaction_blocked(uuid) from public,anon,authenticated,service_role;
grant execute on function private.interaction_blocked(uuid) to authenticated,service_role;

create function private.visible_profile_id(p_handle text) returns uuid
language sql stable security definer set search_path=''
as $$ select d.user_id from public.public_profile_drafts d where d.handle=p_handle
 and d.published and d.publication_consent_at is not null
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id
  and a.slug='privacy' and a.version=d.publication_privacy_version) $$;
revoke all on function private.visible_profile_id(text) from public,anon,authenticated,service_role;

create function public.profile_block_state(p_handle text) returns boolean
language plpgsql stable security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; own boolean; begin
 if caller is null then return null; end if;
 target:=private.visible_profile_id(p_handle);
 if target is null or target=caller then return null; end if;
 select exists(select 1 from private.user_blocks where blocker_id=caller and blocked_id=target) into own;
 if not own and not private.block_creation_enabled() then return null; end if;
 return own;
end $$;
revoke all on function public.profile_block_state(text) from public,anon,authenticated,service_role;
grant execute on function public.profile_block_state(text) to authenticated;
create function public.set_profile_block(p_handle text,p_blocked boolean) returns boolean
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; begin
 if caller is null or p_blocked is null then return null; end if;
 target:=private.visible_profile_id(p_handle);
 if target is null or target=caller then return null; end if;
 if p_blocked then
   if not private.block_creation_enabled() then return null; end if;
   insert into private.user_blocks(blocker_id,blocked_id) values(caller,target) on conflict do nothing;
 else
   delete from private.user_blocks where blocker_id=caller and blocked_id=target;
 end if;
 return p_blocked;
end $$;
revoke all on function public.set_profile_block(text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_profile_block(text,boolean) to authenticated;

-- Unblock remains possible from settings when the other person changes or
-- unpublishes their public profile. No private names, emails or profile fields.
create function public.my_blocked_profiles() returns table(blocked_id uuid,handle text,public_name text,blocked_at timestamptz)
language sql stable security definer set search_path=''
as $$ select b.blocked_id,d.handle,d.public_name,b.created_at from private.user_blocks b
 left join public.public_profile_drafts d on d.user_id=b.blocked_id and d.published and d.publication_consent_at is not null
  and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version)
 where b.blocker_id=auth.uid() order by b.created_at desc,b.blocked_id $$;
revoke all on function public.my_blocked_profiles() from public,anon,authenticated,service_role;
grant execute on function public.my_blocked_profiles() to authenticated;
create function public.unblock_my_profile_user(p_user uuid) returns boolean
language plpgsql security definer set search_path=''
as $$ begin
 if auth.uid() is null or p_user is null or p_user=auth.uid() then return false; end if;
 delete from private.user_blocks where blocker_id=auth.uid() and blocked_id=p_user;
 return found;
end $$;
revoke all on function public.unblock_my_profile_user(uuid) from public,anon,authenticated,service_role;
grant execute on function public.unblock_my_profile_user(uuid) to authenticated;

-- Narrow actor-scoped eligibility projections by authorized project; only
-- eligible IDs are returned (not reason, direction, or a block list).
create function public.project_reply_members(p_project bigint,p_targets uuid[] default null) returns table(user_id uuid)
language sql stable security definer set search_path=''
as $$
 with candidates as (
   select m.user_id from public.project_members m where m.project_id=p_project and (p_targets is null or m.user_id=any(p_targets))
   union select c.author_id from public.commentaries c where c.project_id=p_project and c.author_id=any(p_targets)
   union select d.author_id from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
    where c.project_id=p_project and d.author_id=any(p_targets)
   union select n.author_id from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
    where a.project_id=p_project and n.author_id=any(p_targets)
 )
 select c.user_id from candidates c where auth.uid() is not null and private.can_read(p_project)
  and (p_targets is null or cardinality(p_targets)<=2000) and not private.interaction_blocked(c.user_id)
 $$;
revoke all on function public.project_reply_members(bigint,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.project_reply_members(bigint,uuid[]) to authenticated;

create function public.block_management_available() returns boolean
language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and (private.block_creation_enabled() or
 exists(select 1 from private.user_blocks where blocker_id=auth.uid())) $$;
revoke all on function public.block_management_available() from public,anon,authenticated,service_role;
grant execute on function public.block_management_available() to authenticated;

-- Database enforcement also covers direct client INSERTs. The target of a
-- nested reply is its immediate parent, not a third party in the same thread.
-- Existing shared content remains readable/editable according to project RLS.
create function private.guard_blocked_commentary_reply() returns trigger
language plpgsql security invoker set search_path=''
as $$ declare target uuid; begin
 if new.reply_to_id is null then
   select c.author_id into target from public.commentaries c where c.id=new.commentary_id;
 else
   select d.author_id into target from public.project_commentary_discussions d where d.id=new.reply_to_id and d.commentary_id=new.commentary_id;
 end if;
 if private.interaction_blocked(target) then
   raise exception 'Reply target unavailable' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_blocked_commentary_reply() from public,anon,authenticated,service_role;
create trigger guard_blocked_commentary_reply before insert on public.project_commentary_discussions
for each row execute function private.guard_blocked_commentary_reply();

create function private.guard_blocked_article_reply() returns trigger
language plpgsql security invoker set search_path=''
as $$ declare target uuid; begin
 if new.parent_id is null then return new; end if;
 select n.author_id into target from public.chapter_intro_notes n where n.id=new.parent_id and n.article_id=new.article_id;
 if private.interaction_blocked(target) then
   raise exception 'Reply target unavailable' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_blocked_article_reply() from public,anon,authenticated,service_role;
create trigger guard_blocked_article_reply before insert on public.chapter_intro_notes
for each row execute function private.guard_blocked_article_reply();

-- Membership- and visibility-safe mention candidate list filters both
-- directions. Existing stored tags remain as prose; blocked activity is not
-- delivered, even if it predates the block.
create or replace function private.review_mention_candidates(p_project bigint)
returns table(user_id uuid,label text) language sql stable security definer set search_path=''
as $$ with candidates as (
  select m.user_id,coalesce(p.published and p.search_discoverable and p.publication_consent_at is not null and p.handle is not null,false) public_handle,
    case when p.published and p.search_discoverable and p.publication_consent_at is not null and p.handle is not null
         then '@'||p.handle else '@member-'||coalesce(nullif(lower(regexp_replace(i.initials,'[^[:alnum:]]','','g')),''),'id')||'-'||right(replace(m.user_id::text,'-',''),4) end label
  from public.project_members m left join public.public_profile_drafts p on p.user_id=m.user_id
  left join private.studio_member_icons(p_project) i on i.user_id=m.user_id
  where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project) and not private.interaction_blocked(m.user_id)
), distinct_labels as (
  select *,count(*) over(partition by label) collisions from candidates
)
select user_id,case when collisions>1 and not public_handle then label||'-'||replace(user_id::text,'-','') else label end
from distinct_labels order by 2,1 $$;
revoke all on function private.review_mention_candidates(bigint) from public,anon;
grant execute on function private.review_mention_candidates(bigint) to authenticated;

create or replace function private.review_reply_visible(p_reply bigint) returns boolean
language sql stable security invoker set search_path=''
as $$ select exists(select 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
 where d.id=p_reply and private.can_read(c.project_id) and auth.uid() is not null and not private.interaction_blocked(d.author_id) and
 ((c.author_id=auth.uid() and d.author_id<>auth.uid())
  or d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text))
  or exists(select 1 from private.commentary_direct_reply_targets t where t.reply_id=d.id and t.recipient_id=auth.uid()))) $$;


create or replace function private.personal_review_candidates(p_project bigint default null)
returns table(reply_id bigint,read_at timestamptz,unresolved_on_mine boolean,mentioned boolean)
language sql stable security invoker set search_path=''
as $$
  with candidates as (
    select d.id from public.commentaries c join public.project_commentary_discussions d on d.commentary_id=c.id
      where c.author_id=(select auth.uid()) and d.author_id<>(select auth.uid()) and d.resolved_at is null
        and (p_project is null or c.project_id=p_project)
    union
    select d.id from public.project_commentary_discussions d where d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',(select auth.uid())::text))
  )
  select d.id,case when rr.read_at>=coalesce(d.edited_at,d.created_at) then rr.read_at end,
    c.author_id=(select auth.uid()) and d.author_id<>(select auth.uid()) and d.resolved_at is null,
    d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',(select auth.uid())::text))
  from candidates x join public.project_commentary_discussions d on d.id=x.id join public.commentaries c on c.id=d.commentary_id
  left join public.review_reply_receipts rr on rr.reply_id=d.id and rr.user_id=(select auth.uid())
  where auth.uid() is not null and not private.interaction_blocked(d.author_id) and private.can_read(c.project_id) and (p_project is null or c.project_id=p_project)
$$;
revoke all on function private.personal_review_candidates(bigint) from public,anon;
grant execute on function private.personal_review_candidates(bigint) to authenticated;


create or replace function private.review_activity_candidates(p_project bigint)
returns table(source_kind text,reply_id bigint,project_id bigint,created_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean)
language sql stable security invoker set search_path=''
as $$
 with article_ids as (
   select t.reply_id from private.article_direct_reply_targets t
   union
   select t.reply_id from private.article_mention_targets t
 ), commentary_ids as (
   select r.reply_id from private.personal_review_candidates(p_project) r
   union
   select t.reply_id from private.commentary_direct_reply_targets t
 )
 select 'commentary'::text,d.id,c.project_id,d.created_at,
   case when rr.read_at>=coalesce(d.edited_at,d.created_at) then rr.read_at end,
   c.author_id=auth.uid() and d.author_id<>auth.uid() and d.resolved_at is null,
   d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text)),
   exists(select 1 from private.commentary_direct_reply_targets t where t.reply_id=d.id)
 from commentary_ids x join public.project_commentary_discussions d on d.id=x.reply_id
 join public.commentaries c on c.id=d.commentary_id
 left join public.review_reply_receipts rr on rr.reply_id=d.id and rr.user_id=auth.uid()
 where auth.uid() is not null and not private.interaction_blocked(d.author_id) and private.can_read(c.project_id) and (p_project is null or c.project_id=p_project)
 union all
 select 'article'::text,n.id,a.project_id,n.created_at,rr.read_at,false,
   exists(select 1 from private.article_mention_targets mt where mt.reply_id=n.id),
   exists(select 1 from private.article_direct_reply_targets dt where dt.reply_id=n.id)
 from article_ids t join public.chapter_intro_notes n on n.id=t.reply_id
 join public.chapter_intro_articles a on a.id=n.article_id
 left join private.article_activity_receipts rr on rr.reply_id=n.id and rr.user_id=auth.uid()
 where auth.uid() is not null and not private.interaction_blocked(n.author_id) and private.can_read(a.project_id) and (p_project is null or a.project_id=p_project)
$$;
revoke all on function private.review_activity_candidates(bigint) from public,anon;
grant execute on function private.review_activity_candidates(bigint) to authenticated;


drop policy commentary_direct_own on private.commentary_direct_reply_targets;
create policy commentary_direct_own on private.commentary_direct_reply_targets for select to authenticated using(
  recipient_id=(select auth.uid()) and exists(
    select 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
    where d.id=reply_id and not private.interaction_blocked(d.author_id) and private.can_read(c.project_id)
      and exists(select 1 from public.project_members m where m.project_id=c.project_id and m.user_id=auth.uid())
  )
);

drop policy article_direct_own on private.article_direct_reply_targets;
create policy article_direct_own on private.article_direct_reply_targets for select to authenticated using(
  recipient_id=(select auth.uid()) and exists(
    select 1 from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
    where n.id=reply_id and not private.interaction_blocked(n.author_id) and private.can_read(a.project_id)
      and exists(select 1 from public.project_members m where m.project_id=a.project_id and m.user_id=auth.uid())
  )
);


drop policy article_mentions_own on private.article_mention_targets;
create policy article_mentions_own on private.article_mention_targets for select to authenticated using(
 recipient_id=(select auth.uid()) and exists(
  select 1 from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
  where n.id=reply_id and not private.interaction_blocked(n.author_id) and private.can_read(a.project_id)
    and exists(select 1 from public.project_members m where m.project_id=a.project_id and m.user_id=auth.uid())
 )
);


-- Email invitation links are created by the owner and shared manually.
-- Do not turn invite creation into an account-email enumeration oracle.
-- Instead hide inbound blocked links and prevent explicit or automatic
-- acceptance, including invitations made before the block.
drop policy project_invites_select on public.project_invites;
create policy project_invites_select on public.project_invites for select to authenticated using(
 (select private.is_owner(project_id)) or
 (email=lower(coalesce(((select auth.jwt())->>'email'),'')) and not private.interaction_blocked(invited_by))
);
create or replace function public.accept_project_invite(p_token text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.project_invites%rowtype;
  caller uuid := (select auth.uid());
  caller_email text := lower(coalesce((select auth.jwt() ->> 'email'), ''));
begin
  if caller is null then
    raise exception 'sign in required';
  end if;
  if p_token is null or char_length(p_token) < 16 then
    raise exception 'invite not found';
  end if;

  select * into inv
  from public.project_invites
  where token = p_token
  for update;

  if not found then
    raise exception 'invite not found';
  end if;
  if inv.accepted_at is not null then
    raise exception 'invite already accepted';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite expired';
  end if;
  if caller_email = '' or caller_email <> inv.email then
    raise exception 'invite email does not match this account';
  end if;
  if private.interaction_blocked(inv.invited_by) then
    raise exception 'invite not found';
  end if;
  if not public.has_current_legal_acceptance(caller) then
    raise exception 'legal acceptance required';
  end if;

  insert into public.project_members (project_id, user_id, role, access_level, permissions)
  values (inv.project_id, caller, inv.role, inv.access_level, inv.permissions)
  on conflict (project_id, user_id) do nothing;

  update public.project_invites
  set accepted_at = now()
  where id = inv.id
    and accepted_at is null;

  return inv.project_id;
end;
$$;
create or replace function public.accept_my_invites()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  caller_email text := lower(coalesce((select auth.jwt() ->> 'email'), ''));
  accepted integer := 0;
  inv public.project_invites%rowtype;
begin
  if caller is null or caller_email = '' then
    return 0;
  end if;
  if not public.has_current_legal_acceptance(caller) then
    return 0;
  end if;

  for inv in
    select *
    from public.project_invites
    where email = caller_email
      and accepted_at is null
      and expires_at >= now()
      and not private.interaction_blocked(invited_by)
    for update
  loop
    insert into public.project_members (project_id, user_id, role, access_level, permissions)
    values (inv.project_id, caller, inv.role, inv.access_level, inv.permissions)
    on conflict (project_id, user_id) do nothing;

    update public.project_invites
    set accepted_at = now()
    where id = inv.id
      and accepted_at is null;

    accepted := accepted + 1;
  end loop;

  return accepted;
end;
$$;

commit;
