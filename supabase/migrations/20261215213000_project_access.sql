-- Granular membership permissions; existing links and coarse roles remain valid.
begin;
alter table public.project_members add column access_level text,
 add column permissions text[] not null default '{}',
 add constraint project_members_valid_access check ((
   (access_level is null and permissions = '{}') or
   (access_level in ('read_only','reply_only','full_editor','admin','custom')
    and role = case when access_level='full_editor' then 'editor' else 'viewer' end
    and array_position(permissions,null) is null and cardinality(permissions)<=8
    and permissions <@ array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
    and (access_level='custom' or permissions='{}'))
 ) is true);
alter table public.project_invites add column access_level text,
 add column permissions text[] not null default '{}',
 add constraint project_invites_valid_access check ((
   (access_level is null and permissions = '{}') or
   (access_level in ('read_only','reply_only','full_editor','admin','custom')
    and role = case when access_level='full_editor' then 'editor' else 'viewer' end
    and array_position(permissions,null) is null and cardinality(permissions)<=8
    and permissions <@ array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
    and (access_level='custom' or permissions='{}'))
 ) is true);

create function private.effective_project_access(p_project bigint)
returns text language sql stable security definer set search_path = ''
as $$
  select case when role='owner' then 'owner'
    else coalesce(access_level,case when role='editor' then 'full_editor' else 'read_only' end) end
  from public.project_members where project_id=p_project and user_id=(select auth.uid())
$$;
create function private.is_project_admin(p_project bigint)
returns boolean language sql stable security invoker set search_path = ''
as $$ select coalesce(private.effective_project_access(p_project) in ('owner','admin'),false) $$;
create or replace function private.can_edit(p_project_id bigint)
returns boolean language sql stable security invoker set search_path = ''
as $$ select coalesce(private.effective_project_access(p_project_id) in ('owner','admin','full_editor'),false) $$;

create function private.has_project_permission(p_project bigint,p_permission text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select p_permission=any(
    case when role='owner' then array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
         else case coalesce(access_level,case when role='editor' then 'full_editor' else 'read_only' end)
         when 'full_editor' then array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[] when 'admin' then array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
         when 'reply_only' then array['add_replies','edit_replies','delete_replies']::text[]
         when 'custom' then permissions else '{}'::text[] end end
  ) from public.project_members where project_id=p_project and user_id=(select auth.uid())),false)
$$;
revoke all on function private.effective_project_access(bigint), private.is_project_admin(bigint),
  private.has_project_permission(bigint,text) from public, anon;
grant execute on function private.effective_project_access(bigint), private.is_project_admin(bigint),
  private.has_project_permission(bigint,text) to authenticated;

create function private.project_post_access(p_project bigint,p_author uuid,p_permission text)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_project_admin(p_project) or
 coalesce(p_author=(select auth.uid()) and private.has_project_permission(p_project,p_permission),false) $$;
revoke all on function private.project_post_access(bigint,uuid,text) from public, anon;
grant execute on function private.project_post_access(bigint,uuid,text) to authenticated;
drop policy commentaries_insert on public.commentaries;
create policy commentaries_insert on public.commentaries for insert to authenticated with check (author_id=(select auth.uid()) and private.has_project_permission(project_id,'add_commentary'));
drop policy commentaries_update on public.commentaries;
create policy commentaries_update on public.commentaries for update to authenticated using (private.project_post_access(project_id,author_id,'edit_commentary')) with check (private.project_post_access(project_id,author_id,'edit_commentary'));
drop policy commentaries_delete on public.commentaries;
create policy commentaries_delete on public.commentaries for delete to authenticated using (private.project_post_access(project_id,author_id,'delete_commentary')
 and (private.is_project_admin(project_id) or not exists (
   select 1 from public.project_commentary_discussions r where r.commentary_id=commentaries.id
   and r.author_id is distinct from (select auth.uid())
 )));
drop policy articles_insert on public.articles;
create policy articles_insert on public.articles for insert to authenticated with check (author_id=(select auth.uid()) and private.has_project_permission(project_id,'add_commentary'));
drop policy articles_update on public.articles;
create policy articles_update on public.articles for update to authenticated using (private.project_post_access(project_id,author_id,'edit_commentary')) with check (private.project_post_access(project_id,author_id,'edit_commentary'));
drop policy articles_delete on public.articles;
create policy articles_delete on public.articles for delete to authenticated using (private.project_post_access(project_id,author_id,'delete_commentary'));
drop policy project_verse_translations_insert on public.project_verse_translations;
create policy project_verse_translations_insert on public.project_verse_translations for insert to authenticated with check (private.has_project_permission(project_id,'edit_translation') and updated_by=(select auth.uid()));
drop policy project_verse_translations_update on public.project_verse_translations;
create policy project_verse_translations_update on public.project_verse_translations for update to authenticated using (private.has_project_permission(project_id,'edit_translation')) with check (private.has_project_permission(project_id,'edit_translation') and updated_by=(select auth.uid()));
drop policy project_verse_translations_delete on public.project_verse_translations;
create policy project_verse_translations_delete on public.project_verse_translations for delete to authenticated using (private.has_project_permission(project_id,'edit_translation'));
drop policy editor_insert on public.project_verse_translation_footnotes;
create policy editor_insert on public.project_verse_translation_footnotes for insert to authenticated with check (private.has_project_permission(project_id,'edit_translation'));
drop policy editor_update on public.project_verse_translation_footnotes;
create policy editor_update on public.project_verse_translation_footnotes for update to authenticated using (private.has_project_permission(project_id,'edit_translation')) with check (private.has_project_permission(project_id,'edit_translation'));
drop policy editor_delete on public.project_verse_translation_footnotes;
create policy editor_delete on public.project_verse_translation_footnotes for delete to authenticated using (private.has_project_permission(project_id,'edit_translation'));
create or replace function private.can_write_commentary(p_commentary_id bigint)
returns boolean language sql stable security invoker set search_path = ''
as $$ select exists(select 1 from public.commentaries p where p.id=p_commentary_id and
 (private.project_post_access(p.project_id,p.author_id,'edit_commentary')
 or (p.author_id=(select auth.uid()) and p.created_at=transaction_timestamp()
     and private.has_project_permission(p.project_id,'add_commentary')))) $$;
create or replace function private.can_write_article(p_article_id bigint)
returns boolean language sql stable security invoker set search_path = ''
as $$ select exists(select 1 from public.articles p where p.id=p_article_id and
 (private.project_post_access(p.project_id,p.author_id,'edit_commentary')
 or (p.author_id=(select auth.uid()) and p.created_at=transaction_timestamp()
     and private.has_project_permission(p.project_id,'add_commentary')))) $$;

create function private.protect_commentary_replies() returns trigger
language plpgsql security invoker set search_path=''
as $$ begin
  if (select auth.uid()) is not null and not private.is_project_admin(old.project_id)
    and exists (select 1 from public.project_commentary_discussions r where r.commentary_id=old.id
      and r.author_id is distinct from (select auth.uid())) then
    raise exception 'Only a project admin can delete commentary with other authors’ replies' using errcode='42501';
  end if;
  return old;
end $$;
revoke all on function private.protect_commentary_replies() from public,anon;
create trigger protect_commentary_replies before delete on public.commentaries
for each row execute function private.protect_commentary_replies();

create function private.keep_project_post_identity() returns trigger
language plpgsql security invoker set search_path=''
as $$ begin
  if new.author_id is distinct from old.author_id or new.project_id is distinct from old.project_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Post author, project, and creation time cannot change' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.keep_project_post_identity() from public,anon;
create trigger keep_commentary_identity before update on public.commentaries
for each row execute function private.keep_project_post_identity();
create trigger keep_article_identity before update on public.articles
for each row execute function private.keep_project_post_identity();
create function private.anchor_project_post_time() returns trigger
language plpgsql security invoker set search_path=''
as $$ begin
  if (select auth.uid()) is not null then new.created_at:=transaction_timestamp(); end if;
  return new;
end $$;
revoke all on function private.anchor_project_post_time() from public,anon;
create trigger anchor_commentary_post_time before insert on public.commentaries
for each row execute function private.anchor_project_post_time();
create trigger anchor_article_post_time before insert on public.articles
for each row execute function private.anchor_project_post_time();
drop policy project_discussion_post on public.project_commentary_discussions;
create policy project_discussion_post on public.project_commentary_discussions for insert to authenticated with check (author_id=(select auth.uid()) and exists(select 1 from public.commentaries c where c.id=commentary_id and (private.has_project_permission(c.project_id,'add_replies'))));
drop policy project_discussion_edit_or_resolve on public.project_commentary_discussions;
create policy project_discussion_edit_or_resolve on public.project_commentary_discussions for update to authenticated using (exists(select 1 from public.commentaries c where c.id=commentary_id and (private.project_post_access(c.project_id,project_commentary_discussions.author_id,'edit_replies') or private.project_post_access(c.project_id,c.author_id,'resolve_replies')))) with check (exists(select 1 from public.commentaries c where c.id=commentary_id and (private.project_post_access(c.project_id,project_commentary_discussions.author_id,'edit_replies') or private.project_post_access(c.project_id,c.author_id,'resolve_replies'))));
drop policy project_discussion_delete on public.project_commentary_discussions;
create policy project_discussion_delete on public.project_commentary_discussions for delete to authenticated using (exists(select 1 from public.commentaries c where c.id=commentary_id and (private.project_post_access(c.project_id,project_commentary_discussions.author_id,'delete_replies'))));

create or replace function private.studio_guard_reply() returns trigger
language plpgsql security invoker set search_path=''
as $$ declare parent public.commentaries%rowtype; begin
 select * into parent from public.commentaries where id=old.commentary_id;
 if new.body is distinct from old.body then
   if not private.project_post_access(parent.project_id,old.author_id,'edit_replies') then
     raise exception 'Cannot edit this reply' using errcode='42501';
   end if;
   new.edited_at:=now();
 end if;
 if new.resolved_at is distinct from old.resolved_at then
   if not private.project_post_access(parent.project_id,parent.author_id,'resolve_replies') then
     raise exception 'Cannot resolve this reply' using errcode='42501';
   end if;
   if new.resolved_at is not null then new.resolved_at:=now(); end if;
 end if;
 return new;
end $$;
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
create or replace function public.save_project_english(
  p_project_id bigint, p_book_slug text, p_chapter integer, p_verse_id bigint, p_body text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not private.has_project_permission(p_project_id,'edit_translation') then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_body is not null and p_body !~ '[^[:space:]]' then
    raise exception 'Translation cannot be blank' using errcode = '22023';
  end if;
  insert into public.project_verse_translations
    (project_id, verse_id, body, base_translation_id, updated_by, is_edited)
  select p_project_id, v.id, coalesce(p_body, t.body, ''), w.translation_id,
    (select auth.uid()), p_body is not null
  from public.books b
  join public.chapters c on c.book_id = b.id
  join public.verses v on v.chapter_id = c.id
  left join public.work_base_translations w on w.work_id = b.work_id
  left join public.verse_translations t on t.verse_id = v.id and t.translation_id = w.translation_id
  where b.slug = p_book_slug
    and c.number = p_chapter and v.id = p_verse_id
  on conflict (project_id, verse_id) do update
    set body = excluded.body, base_translation_id = excluded.base_translation_id,
      updated_by = excluded.updated_by, is_edited = excluded.is_edited;
  if not found then
    raise exception 'Verse is not in this chapter' using errcode = '22023';
  end if;
end;
$$;
create or replace function public.studio_save_commentary(
  p_project bigint, p_verse bigint, p_entry bigint, p_style text, p_title text,
  p_body text, p_document jsonb, p_end bigint, p_notes jsonb
) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare v_id bigint;
begin
  if not private.has_project_permission(p_project,case when p_entry is null then 'add_commentary' else 'edit_commentary' end) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.verses v where v.id = p_verse
  ) or p_style not in ('lemma','note','callout') or char_length(btrim(p_body)) not between 1 and 20000
    or char_length(coalesce(p_title, '')) > 200 or p_document ->> 'type' is distinct from 'doc'
    or octet_length(p_document::text) > 150000
    or coalesce(jsonb_typeof(p_notes), '') <> 'array' then
    raise exception 'Invalid commentary';
  end if;
  if p_end is not null and not exists (
    select 1 from public.verses a join public.verses b on a.chapter_id = b.chapter_id
    where a.id = p_verse and b.id = p_end and b.number > a.number
  ) then raise exception 'Invalid passage end'; end if;
  if jsonb_array_length(p_notes) > 100 or exists (
    select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    where sort_order is null or sort_order not between 1 and 9999 or body is null or char_length(btrim(body)) not between 1 and 12000
  ) then raise exception 'Invalid footnote'; end if;

  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse, 0));
  if p_entry is null then
    insert into public.commentaries(project_id, verse_id, author_id, sort_order, kind, title, body, body_doc, end_verse_id)
    values (p_project, p_verse, auth.uid(),
      coalesce((select max(c.sort_order) from public.commentaries c where c.project_id=p_project and c.verse_id=p_verse), -1)+1,
      p_style, nullif(btrim(p_title), ''), p_body, p_document, p_end)
    returning id into v_id;
  else
    update public.commentaries set kind=p_style, title=nullif(btrim(p_title), ''), body=p_body,
      body_doc=p_document, end_verse_id=p_end
    where id=p_entry and project_id=p_project and verse_id=p_verse returning id into v_id;
  end if;
  if v_id is null then raise exception 'Commentary not found'; end if;
  insert into public.commentary_footnotes(commentary_id, sort_order, body)
    select v_id, n.sort_order, btrim(n.body) from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    on conflict (commentary_id, sort_order) do update set body=excluded.body;
  return v_id;
end $$;
create or replace function public.studio_move_commentary(p_project bigint, p_verse bigint, p_entry bigint, p_delta integer)
returns void language plpgsql security invoker set search_path = ''
as $$
declare v_ids bigint[]; v_old integer; v_new integer;
begin
  if not (private.is_project_admin(p_project) or private.has_project_permission(p_project,'edit_commentary')) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_delta is null or p_delta not in (-1,1) then raise exception 'Invalid direction'; end if;
  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse, 0));
  if not private.is_project_admin(p_project) and exists (
    select 1 from public.commentaries c where c.project_id=p_project and c.verse_id=p_verse
      and c.author_id is distinct from (select auth.uid())
  ) then raise exception 'Only a project admin can reorder mixed-author commentary' using errcode='42501'; end if;
  select array_agg(c.id order by c.sort_order,c.id) into v_ids from public.commentaries c
    where c.project_id=p_project and c.verse_id=p_verse;
  v_old := array_position(v_ids,p_entry);
  v_new := v_old+p_delta;
  if v_old is null then raise exception 'Commentary not found'; end if;
  if v_new < 1 or v_new > cardinality(v_ids) then return; end if;
  v_ids[v_old] := v_ids[v_new];
  v_ids[v_new] := p_entry;
  update public.commentaries c set sort_order=(x.seq-1)::integer
    from unnest(v_ids) with ordinality as x(id,seq)
    where c.id=x.id and c.project_id=p_project and c.verse_id=p_verse
      and c.sort_order is distinct from (x.seq-1)::integer;
end $$;
create or replace function public.studio_reorder_commentary(p_project bigint, p_verse bigint, p_order bigint[])
returns void
language plpgsql security invoker set search_path = ''
as $$
declare current_ids bigint[];
begin
  if not (private.is_project_admin(p_project) or private.has_project_permission(p_project,'edit_commentary')) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_order is null or cardinality(p_order) not between 2 and 500 or array_position(p_order, null) is not null then
    raise exception 'Invalid commentary order' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse, 0));
  if not private.is_project_admin(p_project) and exists (
    select 1 from public.commentaries c where c.project_id=p_project and c.verse_id=p_verse
      and c.author_id is distinct from (select auth.uid())
  ) then raise exception 'Only a project admin can reorder mixed-author commentary' using errcode='42501'; end if;
  select coalesce(array_agg(c.id), '{}'::bigint[]) into current_ids
    from public.commentaries c where c.project_id = p_project and c.verse_id = p_verse;
  if cardinality(current_ids) <> cardinality(p_order) or not (current_ids @> p_order and p_order @> current_ids) then
    raise exception 'Commentary list changed' using errcode = '22023';
  end if;
  update public.commentaries c set sort_order = (desired.seq - 1)::integer
    from unnest(p_order) with ordinality as desired(id, seq)
    where c.id = desired.id and c.project_id = p_project and c.verse_id = p_verse
      and c.sort_order is distinct from (desired.seq - 1)::integer;
end;
$$;

alter policy chapter_intro_notes_add on public.chapter_intro_notes with check (
  author_id=(select auth.uid()) and exists (
    select 1 from public.chapter_intro_articles a where a.id=article_id
    and private.has_project_permission(a.project_id,'add_replies')
  )
);
commit;
