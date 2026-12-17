-- Let active members edit their own posts and retain Admin moderation. Creation,
-- moderation of replies, deletion, and reordering keep their separate gates.
create or replace function private.can_edit_verse_post(p_project bigint,p_author uuid)
returns boolean language sql stable security invoker set search_path=''
as $$ select private.is_project_admin(p_project) or coalesce(p_author=(select auth.uid())
  and private.effective_project_access(p_project) is not null,false) $$;
revoke all on function private.can_edit_verse_post(bigint,uuid) from public,anon;
grant execute on function private.can_edit_verse_post(bigint,uuid) to authenticated;

drop policy commentaries_update on public.commentaries;
create policy commentaries_update on public.commentaries for update to authenticated
using (private.can_edit_verse_post(project_id,author_id))
with check (private.can_edit_verse_post(project_id,author_id));

-- Retain distinct reorder and verse-scoping checks. Preserve trusted
-- positional insertion (which runs as the owner of its private function).
create or replace function private.guard_verse_post_edit() returns trigger
language plpgsql security invoker set search_path=''
as $$ begin
  if current_user='authenticated' then
    if new.id is distinct from old.id or new.verse_id is distinct from old.verse_id then
      raise exception 'Commentary identity and starting verse cannot change' using errcode='42501';
    end if;
    if (to_jsonb(new) - array['sort_order','updated_at']) is distinct from (to_jsonb(old) - array['sort_order','updated_at'])
      and not private.can_edit_verse_post(old.project_id,old.author_id) then
      raise exception 'Only the commentary author or an admin can edit it' using errcode='42501';
    end if;
    if new.sort_order is distinct from old.sort_order
      and not private.project_post_access(old.project_id,old.author_id,'edit_commentary') then
      raise exception 'Cannot reorder this commentary' using errcode='42501';
    end if;
    if new.end_verse_id is distinct from old.end_verse_id and new.end_verse_id is not null
      and not exists (select 1 from public.verses a join public.verses b on a.chapter_id=b.chapter_id
        where a.id=old.verse_id and b.id=new.end_verse_id and b.number>a.number) then
      raise exception 'Invalid passage end' using errcode='22023';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_verse_post_edit() from public,anon;
do $$ begin
  if not exists (select 1 from pg_trigger where tgrelid='public.commentaries'::regclass
    and tgname='guard_verse_post_edit' and not tgisinternal) then
    create trigger guard_verse_post_edit before update on public.commentaries
    for each row execute function private.guard_verse_post_edit();
  end if;
end $$;

create or replace function private.can_write_commentary(p_commentary_id bigint)
returns boolean language sql stable security invoker set search_path=''
as $$ select exists(select 1 from public.commentaries c where c.id=p_commentary_id
  and private.can_edit_verse_post(c.project_id,c.author_id)) $$;

drop policy project_discussion_edit_or_resolve on public.project_commentary_discussions;
create policy project_discussion_edit_or_resolve on public.project_commentary_discussions for update to authenticated using (exists(select 1 from public.commentaries c where c.id=commentary_id and (private.can_edit_verse_post(c.project_id,project_commentary_discussions.author_id) or private.project_post_access(c.project_id,c.author_id,'resolve_replies')))) with check (exists(select 1 from public.commentaries c where c.id=commentary_id and (private.can_edit_verse_post(c.project_id,project_commentary_discussions.author_id) or private.project_post_access(c.project_id,c.author_id,'resolve_replies'))));

create or replace function private.studio_guard_reply() returns trigger
language plpgsql security invoker set search_path=''
as $$ declare parent public.commentaries%rowtype; begin
 select * into parent from public.commentaries where id=old.commentary_id;
 if new.body is distinct from old.body then
   if not private.can_edit_verse_post(parent.project_id,old.author_id) then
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

create or replace function public.studio_save_commentary(
  p_project bigint, p_verse bigint, p_entry bigint, p_style text, p_title text,
  p_body text, p_document jsonb, p_end bigint, p_notes jsonb
) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare v_id bigint;
begin
  if p_entry is null and not private.has_project_permission(p_project,'add_commentary') then
    raise exception 'Cannot add commentary to this project' using errcode = '42501';
  end if;
  if p_entry is not null and not exists (
    select 1 from public.commentaries c where c.id=p_entry and c.project_id=p_project and c.verse_id=p_verse
      and private.can_edit_verse_post(c.project_id,c.author_id)
  ) then raise exception 'Only the commentary author or an admin can edit it' using errcode = '42501'; end if;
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
    where id=p_entry and project_id=p_project and verse_id=p_verse
    returning id into v_id;
  end if;
  if v_id is null then raise exception 'Commentary not found'; end if;
  insert into public.commentary_footnotes(commentary_id, sort_order, body)
    select v_id, n.sort_order, btrim(n.body) from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    on conflict (commentary_id, sort_order) do update set body=excluded.body;
  return v_id;
end $$;
