-- Checked verse-translation writes preserve the existing RLS/edition rules.
-- Client recovery remains off unless its dedicated app setting is enabled.
create function public.translation_draft_recovery_available()
returns boolean language sql stable security invoker set search_path=''
as $$ select true $$;
revoke all on function public.translation_draft_recovery_available() from public,anon,service_role;
grant execute on function public.translation_draft_recovery_available() to authenticated;

create function public.studio_save_translation_checked(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint,
  p_body text, p_notes jsonb, p_edition text,
  p_expected_updated_at timestamptz, p_expected_notes jsonb
) returns void language plpgsql security invoker set search_path=''
as $$
declare
  observed timestamptz;
  current_notes jsonb;
begin
  if (select auth.uid()) is null or not coalesce(private.has_project_permission(p_project,'edit_translation'),false) then
    raise exception 'Cannot edit this project' using errcode='42501';
  end if;
  if p_expected_notes is null or jsonb_typeof(p_expected_notes)<>'array' or jsonb_array_length(p_expected_notes)>100 then
    raise exception 'Invalid translation revision' using errcode='22023';
  end if;
  -- Existing writers update the translation row before reconciling footnotes.
  -- Lock it before evaluating the displayed snapshot.
  select t.updated_at into observed from public.project_verse_translations t
    where t.project_id=p_project and t.verse_id=p_verse for update;
  if observed is distinct from p_expected_updated_at then
    raise exception 'Translation revision changed' using errcode='40001';
  end if;
  if observed is null then
    -- Reserve an absent target via the existing unique project/verse key.
    -- A concurrent first editor wins; a conflict must not turn into an upsert.
    -- All of this rolls back if exact save rejects permissions, verse or edition.
    insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
    select p_project,v.id,coalesce(t.body,''),standard.id,(select auth.uid()),false,p_edition
      from public.books b join public.chapters c on c.book_id=b.id
      join public.verses v on v.chapter_id=c.id join public.works w on w.id=b.work_id
      left join public.translations standard on standard.slug=case w.slug when 'tanakh' then 'jps-1917' when 'nt' then 'web' end
      left join public.verse_translations t on t.verse_id=v.id and t.translation_id=standard.id
      where b.slug=p_book and c.number=p_chapter and v.id=p_verse
      on conflict(project_id,verse_id) do nothing;
    if not found then raise exception 'Translation revision changed or passage unavailable' using errcode='40001';end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order),'[]'::jsonb)
    into current_notes from public.project_verse_translation_footnotes n
    where n.project_id=p_project and n.verse_id=p_verse;
  if current_notes is distinct from p_expected_notes then
    raise exception 'Translation footnotes changed' using errcode='40001';
  end if;
  perform public.studio_save_translation_exact(p_project,p_book,p_chapter,p_verse,p_body,p_notes,p_edition);
end $$;
revoke all on function public.studio_save_translation_checked(bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb) from public,anon,service_role;
grant execute on function public.studio_save_translation_checked(bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb) to authenticated;
