-- Align the checked base-edition save with granular Edit translation access.
create or replace function public.studio_save_translation_base(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint,
  p_body text, p_notes jsonb, p_edition text
) returns void language plpgsql security invoker set search_path = ''
as $$
declare active_edition text;
begin
  if not coalesce(private.has_project_permission(p_project,'edit_translation'), false) then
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
