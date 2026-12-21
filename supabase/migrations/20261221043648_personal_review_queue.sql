-- Personal project review: validated account-identity mentions and private read receipts.
-- No notifications are sent; no analytics, public profile fields, or new project privileges.
begin;
alter table public.project_commentary_discussions add column mention_targets jsonb not null default '[]'::jsonb,
  add constraint discussion_mention_targets_shape check (jsonb_typeof(mention_targets) = 'array' and jsonb_array_length(mention_targets) <= 5);
grant insert (mention_targets), update (mention_targets) on public.project_commentary_discussions to authenticated;
create index discussion_review_mentions_idx on public.project_commentary_discussions using gin (mention_targets jsonb_path_ops);
create index discussion_review_unresolved_idx on public.project_commentary_discussions (commentary_id, created_at desc, id desc) where resolved_at is null;

-- A project member can find opted-in searchable public usernames; everyone else
-- gets only a stable, non-identifying collaborator alias, not a private name or email.
create function private.review_mention_candidates(p_project bigint)
returns table(user_id uuid,label text) language sql stable security definer set search_path=''
as $$ with candidates as (
  select m.user_id,coalesce(p.published and p.search_discoverable and p.publication_consent_at is not null and p.handle is not null,false) public_handle,
    case when p.published and p.search_discoverable and p.publication_consent_at is not null and p.handle is not null
         then '@'||p.handle else '@member-'||coalesce(nullif(lower(regexp_replace(i.initials,'[^[:alnum:]]','','g')),''),'id')||'-'||right(replace(m.user_id::text,'-',''),4) end label
  from public.project_members m left join public.public_profile_drafts p on p.user_id=m.user_id
  left join private.studio_member_icons(p_project) i on i.user_id=m.user_id
  where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
), distinct_labels as (
  select *,count(*) over(partition by label) collisions from candidates
)
select user_id,case when collisions>1 and not public_handle then label||'-'||replace(user_id::text,'-','') else label end
from distinct_labels order by 2,1 $$;
revoke all on function private.review_mention_candidates(bigint) from public,anon;
grant execute on function private.review_mention_candidates(bigint) to authenticated;
create function public.review_mention_candidates(p_project bigint)
returns table(user_id uuid,label text) language sql stable security invoker set search_path=''
as $$ select * from private.review_mention_candidates(p_project) $$;
revoke all on function public.review_mention_candidates(bigint) from public,anon;
grant execute on function public.review_mention_candidates(bigint) to authenticated;

-- Identity is UUID, never inferred from display text. A selected label must still be
-- present in the actual reply, and recipients must share the active project.
create function private.guard_discussion_mentions() returns trigger language plpgsql security invoker set search_path=''
as $$
declare parent_project bigint; target jsonb; recipient uuid; mention_label text; recipients uuid[]:='{}'; filtered jsonb:='[]'; legacy_edit boolean:=false; previously_selected boolean:=false;
begin
  if tg_op='UPDATE' then
    if new.mention_targets=old.mention_targets and new.body=old.body then return new; end if;
    legacy_edit:=new.mention_targets=old.mention_targets;
    if not private.can_edit_verse_post((select c.project_id from public.commentaries c where c.id=old.commentary_id),old.author_id) then
      raise exception 'Cannot edit reply mentions' using errcode='42501';
    end if;
  end if;
  select c.project_id into parent_project from public.commentaries c where c.id=new.commentary_id;
  if jsonb_typeof(new.mention_targets) is distinct from 'array' or jsonb_array_length(new.mention_targets)>5 then
    raise exception 'Choose up to five project members' using errcode='22023';
  end if;
  if jsonb_array_length(new.mention_targets)=0 then return new; end if;
  if auth.uid() is null or parent_project is null or not private.can_read(parent_project) then
    raise exception 'Cannot mention project members' using errcode='42501';
  end if;
  for target in select value from jsonb_array_elements(new.mention_targets) loop
    if jsonb_typeof(target) is distinct from 'object' or target - array['user_id','label'] <> '{}'::jsonb or
      coalesce(target->>'user_id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Invalid mention target' using errcode='22023';
    end if;
    recipient:=(target->>'user_id')::uuid; mention_label:=target->>'label';
    if mention_label is null or char_length(mention_label) not between 2 and 80 or left(mention_label,1)<>'@' or mention_label ~ '[[:cntrl:]]' then
      raise exception 'Invalid mention label' using errcode='22023';
    end if;
    if recipient=any(recipients) then raise exception 'Duplicate mention target' using errcode='22023'; end if;
    recipients:=array_append(recipients,recipient);
    if position(mention_label in new.body)=0 or not exists (select 1 from public.project_members m where m.project_id=parent_project and m.user_id=recipient) then
      -- Older clients editing plain text cannot keep a stale tag; an explicit
      -- new selection must be valid or the entire save fails cleanly.
      if legacy_edit then continue; end if;
      raise exception 'A mention must refer to an active project member in the reply' using errcode='22023';
    end if;
    previously_selected:=false;
    if tg_op='UPDATE' then previously_selected:=old.mention_targets @> jsonb_build_array(target); end if;
    if not previously_selected and not exists(select 1 from private.review_mention_candidates(parent_project) candidate where candidate.user_id=recipient and candidate.label=mention_label) then
      raise exception 'Choose the active project mention identity' using errcode='22023';
    end if;
    filtered:=filtered||jsonb_build_array(jsonb_build_object('user_id',recipient::text,'label',mention_label));
  end loop;
  new.mention_targets:=filtered;
  return new;
end $$;
revoke all on function private.guard_discussion_mentions() from public,anon;
create trigger guard_discussion_mentions before insert or update of body,mention_targets on public.project_commentary_discussions
for each row execute function private.guard_discussion_mentions();

-- RLS of projects/commentary/discussions remains authoritative. Extra explicit
-- active membership check makes both the queue and receipt fail closed on removal.
create function private.review_reply_visible(p_reply bigint) returns boolean language sql stable security invoker set search_path=''
as $$ select exists(select 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
  where d.id=p_reply and private.can_read(c.project_id) and auth.uid() is not null and
  ((c.author_id=auth.uid() and d.author_id<>auth.uid()) or d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text)))) $$;
revoke all on function private.review_reply_visible(bigint) from public,anon;
grant execute on function private.review_reply_visible(bigint) to authenticated;

create table public.review_reply_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  reply_id bigint not null references public.project_commentary_discussions(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id,reply_id)
);
create index review_receipts_reply_idx on public.review_reply_receipts(reply_id);
alter table public.review_reply_receipts enable row level security;
revoke all on public.review_reply_receipts from public,anon,authenticated;
grant select,insert(user_id,reply_id),update(read_at) on public.review_reply_receipts to authenticated;
grant all on public.review_reply_receipts to service_role;
create policy own_review_receipts_read on public.review_reply_receipts for select to authenticated using (user_id=(select auth.uid()) and private.review_reply_visible(reply_id));
create policy own_review_receipts_insert on public.review_reply_receipts for insert to authenticated with check (user_id=(select auth.uid()) and private.review_reply_visible(reply_id));
create policy own_review_receipts_update on public.review_reply_receipts for update to authenticated using (user_id=(select auth.uid()) and private.review_reply_visible(reply_id)) with check (user_id=(select auth.uid()) and private.review_reply_visible(reply_id));

create function private.stamp_review_receipt() returns trigger language plpgsql security invoker set search_path=''
as $$ begin new.read_at:=now(); return new; end $$;
revoke all on function private.stamp_review_receipt() from public,anon;
create trigger stamp_review_receipt before insert or update on public.review_reply_receipts for each row execute function private.stamp_review_receipt();

-- Never allow another identity or timestamp supplied by the client to mark read.
create function public.mark_review_reply_read(p_reply bigint) returns boolean language plpgsql security invoker set search_path=''
as $$ begin
  if not private.review_reply_visible(p_reply) then return false; end if;
  insert into public.review_reply_receipts(user_id,reply_id) values (auth.uid(),p_reply)
  on conflict (user_id,reply_id) do update set read_at=now();
  return true;
end $$;
revoke all on function public.mark_review_reply_read(bigint) from public,anon;
grant execute on function public.mark_review_reply_read(bigint) to authenticated;

-- One row per reply, even when both filters match. Only short text and IDs needed
-- for direct navigation are returned; no raw account profile or email.
-- Common lightweight eligibility/attention projection for the badge and page.
-- The header count never scans book/verse text or loads snippets.
create function private.personal_review_candidates(p_project bigint default null)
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
  where auth.uid() is not null and private.can_read(c.project_id) and (p_project is null or c.project_id=p_project)
$$;
revoke all on function private.personal_review_candidates(bigint) from public,anon;
grant execute on function private.personal_review_candidates(bigint) to authenticated;

create function private.personal_review_rows(p_project bigint default null)
returns table(reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,book_title text,chapter_number integer,verse_number integer,commentary_id bigint,commentary_title text,reply_author_id uuid,reply_snippet text,created_at timestamptz,edited_at timestamptz,resolved_at timestamptz,read_at timestamptz,unresolved_on_mine boolean,mentioned boolean,can_resolve boolean)
language sql stable security invoker set search_path=''
as $$
  select d.id,c.project_id,p.slug,p.title,b.slug,b.title,ch.number,v.number,c.id,left(coalesce(nullif(btrim(c.title),''),c.body),120),d.author_id,left(d.body,320),d.created_at,d.edited_at,d.resolved_at,x.read_at,x.unresolved_on_mine,x.mentioned,
      private.project_post_access(c.project_id,c.author_id,'resolve_replies')
  from private.personal_review_candidates(p_project) x join public.project_commentary_discussions d on d.id=x.reply_id join public.commentaries c on c.id=d.commentary_id
  join public.projects p on p.id=c.project_id join public.verses v on v.id=c.verse_id join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
$$;
revoke all on function private.personal_review_rows(bigint) from public,anon;
grant execute on function private.personal_review_rows(bigint) to authenticated;

create function public.personal_review_page(p_mode text default 'unresolved',p_project bigint default null,p_before timestamptz default null,p_before_id bigint default null,p_limit integer default 20)
returns table(reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,book_title text,chapter_number integer,verse_number integer,commentary_id bigint,commentary_title text,reply_author_id uuid,reply_snippet text,created_at timestamptz,edited_at timestamptz,resolved_at timestamptz,read_at timestamptz,unresolved_on_mine boolean,mentioned boolean,can_resolve boolean)
language sql stable security invoker set search_path=''
as $$ select r.* from private.personal_review_rows(p_project) r
 where (p_mode='unresolved' and r.unresolved_on_mine or p_mode='mentions' and r.mentioned or p_mode='all')
   and (p_before is null and p_before_id is null or (r.created_at,r.reply_id)<(p_before,p_before_id))
 order by r.created_at desc,r.reply_id desc limit greatest(1,least(coalesce(p_limit,20),50)) $$;
revoke all on function public.personal_review_page(text,bigint,timestamptz,bigint,integer) from public,anon;
grant execute on function public.personal_review_page(text,bigint,timestamptz,bigint,integer) to authenticated;

create function public.personal_review_summary(p_project bigint default null)
returns table(unresolved bigint,mentions bigint,unread bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select count(*) filter(where r.unresolved_on_mine), count(*) filter(where r.mentioned),
 count(*) filter(where r.read_at is null), count(*) filter(where r.unresolved_on_mine or (r.mentioned and r.read_at is null)) from private.personal_review_candidates(p_project) r $$;
revoke all on function public.personal_review_summary(bigint) from public,anon;
grant execute on function public.personal_review_summary(bigint) to authenticated;
-- Click opens the exact current authorized target; read receipt is transactional.
create function public.open_personal_review_reply(p_reply bigint)
returns table(reply_id bigint,project_slug text,book_slug text,chapter_number integer,verse_number integer,commentary_id bigint)
language plpgsql security invoker set search_path=''
as $$ declare target record; begin
  select r.reply_id,r.project_slug,r.book_slug,r.chapter_number,r.verse_number,r.commentary_id into target
  from private.personal_review_rows(null) r where r.reply_id=p_reply;
  if not found then return; end if;
  if not public.mark_review_reply_read(p_reply) then return; end if;
  return query select target.reply_id,target.project_slug,target.book_slug,target.chapter_number,target.verse_number,target.commentary_id;
end $$;
revoke all on function public.open_personal_review_reply(bigint) from public,anon;
grant execute on function public.open_personal_review_reply(bigint) to authenticated;
commit;
