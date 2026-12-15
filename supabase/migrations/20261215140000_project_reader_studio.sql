-- Private project discussions and transactional editing for the project reader.
create table public.project_commentary_discussions (
  id bigint generated always as identity primary key,
  commentary_id bigint not null references public.commentaries(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  resolved_at timestamptz
);
create index project_commentary_discussions_note_idx
  on public.project_commentary_discussions (commentary_id, created_at, id);
alter table public.project_commentary_discussions enable row level security;
revoke all on public.project_commentary_discussions from public, anon, authenticated;
grant select, insert (commentary_id, author_id, body), update (body, resolved_at), delete on public.project_commentary_discussions to authenticated;
grant usage on sequence public.project_commentary_discussions_id_seq to authenticated;
grant all on public.project_commentary_discussions to service_role;
create policy project_discussion_read on public.project_commentary_discussions
  for select to authenticated using ((select private.can_read_commentary(commentary_id)));
create policy project_discussion_post on public.project_commentary_discussions
  for insert to authenticated with check (
    author_id = (select auth.uid()) and (select private.can_read_commentary(commentary_id))
  );

create policy project_discussion_edit_or_resolve on public.project_commentary_discussions
  for update to authenticated using (
    (select private.can_read_commentary(commentary_id)) and
    (author_id = (select auth.uid()) or exists (
      select 1 from public.commentaries c where c.id = commentary_id and c.author_id = (select auth.uid())
    ))
  ) with check (
    (select private.can_read_commentary(commentary_id)) and
    (author_id = (select auth.uid()) or exists (
      select 1 from public.commentaries c where c.id = commentary_id and c.author_id = (select auth.uid())
    ))
  );
create policy project_discussion_delete on public.project_commentary_discussions
  for delete to authenticated using (
    (select private.can_read_commentary(commentary_id)) and
    (author_id = (select auth.uid()) or exists (
      select 1 from public.commentaries c where c.id = commentary_id and (select private.is_owner(c.project_id))
    ))
  );

create function private.studio_guard_reply() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    if old.author_id is distinct from auth.uid() then
      raise exception 'Only the reply author can edit' using errcode = '42501';
    end if;
    new.edited_at := now();
  end if;
  if new.resolved_at is distinct from old.resolved_at then
    if not exists (select 1 from public.commentaries c where c.id=old.commentary_id and c.author_id=auth.uid()) then
      raise exception 'Only the commentary author can resolve a reply' using errcode = '42501';
    end if;
    if new.resolved_at is not null then new.resolved_at := now(); end if;
  end if;
  return new;
end $$;
revoke all on function private.studio_guard_reply() from public, anon;
create trigger project_discussion_guard before update on public.project_commentary_discussions
  for each row execute function private.studio_guard_reply();

-- Expose only initials to someone who shares this project, never the private profile row.
create function private.studio_member_icons(p_project bigint)
returns table (user_id uuid, initials text)
language sql stable security definer set search_path = ''
as $$
  select m.user_id,
    upper(left(split_part(btrim(coalesce(p.full_name, '')), ' ', 1), 1)
      || coalesce(left((regexp_match(btrim(coalesce(p.full_name, '')), ' +([^ ]+)$'))[1], 1), ''))
  from public.project_members m left join public.profiles p on p.id=m.user_id
  where m.project_id=p_project and (select private.can_read(p_project));
$$;
revoke all on function private.studio_member_icons(bigint) from public, anon;
grant execute on function private.studio_member_icons(bigint) to authenticated;
create function public.studio_member_icons(p_project bigint)
returns table(user_id uuid, initials text)
language sql stable security invoker set search_path = ''
as $$ select * from private.studio_member_icons(p_project); $$;
revoke all on function public.studio_member_icons(bigint) from public, anon;
grant execute on function public.studio_member_icons(bigint) to authenticated;

create function public.studio_save_commentary(
  p_project bigint, p_verse bigint, p_entry bigint, p_style text, p_title text,
  p_body text, p_document jsonb, p_end bigint, p_notes jsonb
) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare v_id bigint;
begin
  if not coalesce(private.can_edit(p_project), false) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.verses v join public.chapters c on c.id = v.chapter_id
    join public.project_books pb on pb.book_id = c.book_id and pb.project_id = p_project
    where v.id = p_verse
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

create function public.studio_save_translation(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint, p_body text, p_notes jsonb
) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_notes), '') <> 'array' then raise exception 'Invalid footnotes'; end if;
  if jsonb_array_length(p_notes) > 100 or exists (
    select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    where sort_order is null or sort_order not between 1 and 9999 or body is null or char_length(btrim(body)) not between 1 and 12000
  ) then raise exception 'Invalid footnote'; end if;
  perform public.save_project_english(p_project, p_book, p_chapter, p_verse, p_body);
  insert into public.project_verse_translation_footnotes(project_id, verse_id, sort_order, body)
    select p_project, p_verse, n.sort_order, btrim(n.body)
    from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    on conflict (project_id, verse_id, sort_order) do update set body=excluded.body;
end $$;

create function public.studio_move_commentary(p_project bigint, p_verse bigint, p_entry bigint, p_delta integer)
returns void language plpgsql security invoker set search_path = ''
as $$
declare v_ids bigint[]; v_old integer; v_new integer;
begin
  if not coalesce(private.can_edit(p_project), false) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_delta is null or p_delta not in (-1,1) then raise exception 'Invalid direction'; end if;
  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse, 0));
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

revoke all on function public.studio_save_commentary(bigint,bigint,bigint,text,text,text,jsonb,bigint,jsonb) from public, anon;
revoke all on function public.studio_save_translation(bigint,text,integer,bigint,text,jsonb) from public, anon;
revoke all on function public.studio_move_commentary(bigint,bigint,bigint,integer) from public, anon;
grant execute on function public.studio_save_commentary(bigint,bigint,bigint,text,text,text,jsonb,bigint,jsonb) to authenticated;
grant execute on function public.studio_save_translation(bigint,text,integer,bigint,text,jsonb) to authenticated;
grant execute on function public.studio_move_commentary(bigint,bigint,bigint,integer) to authenticated;
