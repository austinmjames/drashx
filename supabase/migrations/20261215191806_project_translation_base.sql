-- A project owns one stable base choice; comparing public editions never writes it.
create table public.project_translation_settings (
  project_id bigint primary key references public.projects(id) on delete cascade,
  edition text not null default 'standard' check (edition in ('standard','asv-1901')),
  locked_at timestamptz
);
alter table public.project_translation_settings enable row level security;
revoke all on public.project_translation_settings from public, anon, authenticated;
grant select on public.project_translation_settings to authenticated;
create policy project_translation_settings_member_read
  on public.project_translation_settings for select to authenticated
  using ((select private.can_read(project_id)));

-- No copy or rewrite of existing verse text. Mark projects that already have edits.
insert into public.project_translation_settings(project_id, locked_at)
select project_id, min(updated_at) from public.project_verse_translations
where is_edited group by project_id
on conflict (project_id) do nothing;

alter table public.project_verse_translations add column base_edition text not null default 'standard'
  check (base_edition in ('standard','asv-1901'));

create function private.choose_project_translation(p_project bigint, p_edition text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare changed boolean;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.projects p where p.id=p_project and p.owner_id=(select auth.uid())
  ) then raise exception 'Only the project owner can choose its translation' using errcode='42501'; end if;
  if p_edition is null or p_edition not in ('standard','asv-1901') then
    raise exception 'Choose an available translation' using errcode='22023';
  end if;
  insert into public.project_translation_settings as settings(project_id,edition)
  values (p_project,p_edition)
  on conflict (project_id) do update set edition=excluded.edition
    where settings.locked_at is null
  returning true into changed;
  return coalesce(changed,false);
end $$;
revoke all on function private.choose_project_translation(bigint,text) from public, anon;
grant execute on function private.choose_project_translation(bigint,text) to authenticated;
create function public.choose_project_translation(p_project bigint, p_edition text)
returns boolean language sql security invoker set search_path = ''
as $$ select private.choose_project_translation(p_project,p_edition) $$;
revoke all on function public.choose_project_translation(bigint,text) from public, anon;
grant execute on function public.choose_project_translation(bigint,text) to authenticated;

create function private.lock_translation_on_edit() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not new.is_edited then return new; end if;
  -- Legacy clients continue to save against the original base until an owner
  -- chooses something else. Both selection and first edit serialize on this row.
  insert into public.project_translation_settings(project_id) values (new.project_id)
  on conflict (project_id) do nothing;
  update public.project_translation_settings s
    set locked_at=coalesce(s.locked_at,statement_timestamp())
    where s.project_id=new.project_id and s.edition=new.base_edition;
  if not found then raise exception 'The project translation changed; reopen the editor' using errcode='40001'; end if;
  return new;
end $$;
revoke all on function private.lock_translation_on_edit() from public, anon, authenticated;
create trigger lock_project_base_at_first_edit
before insert or update on public.project_verse_translations
for each row execute function private.lock_translation_on_edit();

create function public.studio_save_translation_base(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint,
  p_body text, p_notes jsonb, p_edition text
) returns void language plpgsql security invoker set search_path = ''
as $$
declare active_edition text;
begin
  if not coalesce(private.can_edit(p_project), false) then
    raise exception 'Cannot edit this project' using errcode='42501';
  end if;
  select s.edition into active_edition from public.project_translation_settings s where s.project_id=p_project;
  if p_edition is distinct from coalesce(active_edition,'standard') then
    raise exception 'The project translation changed; reopen the editor' using errcode='40001';
  end if;
  if p_body is not null and char_length(btrim(p_body)) not between 1 and 20000 then
    raise exception 'Choose a valid translation' using errcode='22023';
  end if;
  if coalesce(jsonb_typeof(p_notes),'') <> 'array' then raise exception 'Invalid footnotes'; end if;
  if jsonb_array_length(p_notes) > 100 or exists (
    select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    where sort_order is null or sort_order not between 1 and 9999 or body is null or char_length(btrim(body)) not between 1 and 12000
  ) then raise exception 'Invalid footnote'; end if;
  insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
  select p_project,v.id,coalesce(p_body,t.body,''),standard.id,(select auth.uid()),p_body is not null,p_edition
  from public.books b
  join public.chapters c on c.book_id=b.id
  join public.verses v on v.chapter_id=c.id
  join public.works work on work.id=b.work_id
  left join public.translations standard on standard.slug=case work.slug when 'tanakh' then 'jps-1917' when 'nt' then 'web' end
  left join public.verse_translations t on t.verse_id=v.id and t.translation_id=standard.id
  where b.slug=p_book and c.number=p_chapter and v.id=p_verse
  on conflict (project_id,verse_id) do update
    set body=excluded.body,base_translation_id=excluded.base_translation_id,
      updated_by=excluded.updated_by,is_edited=excluded.is_edited,base_edition=excluded.base_edition;
  if not found then raise exception 'Verse is not in this chapter' using errcode='22023'; end if;
  if p_body is not null then
    insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body)
    select p_project,p_verse,n.sort_order,btrim(n.body)
    from jsonb_to_recordset(p_notes) as n(sort_order integer,body text)
    on conflict (project_id,verse_id,sort_order) do update set body=excluded.body;
  end if;
end $$;
revoke all on function public.studio_save_translation_base(bigint,text,integer,bigint,text,jsonb,text) from public, anon;
grant execute on function public.studio_save_translation_base(bigint,text,integer,bigint,text,jsonb,text) to authenticated;
