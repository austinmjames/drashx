-- A new RPC keeps old deployments compatible. The existing save validates
-- access, edition and verse, and locks the verse's translation on upsert.
-- In the same transaction reconcile notes omitted from the complete snapshot.
create function public.studio_save_translation_exact(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint,
  p_body text, p_notes jsonb, p_edition text
) returns void language plpgsql security invoker set search_path = ''
as $$
declare active_edition text;
begin
  if not coalesce(private.has_project_permission(p_project, 'edit_translation'), false) then
    raise exception 'Cannot edit this project' using errcode='42501';
  end if;
  if p_body is null and p_notes is distinct from '[]'::jsonb then
    raise exception 'A reset cannot include footnotes' using errcode='22023';
  end if;
  select s.edition into active_edition
    from public.project_translation_settings s where s.project_id=p_project;
  perform public.studio_save_translation_base(
    p_project, p_book, p_chapter, p_verse, p_body, p_notes,
    coalesce(p_edition, active_edition, 'standard')
  );
  delete from public.project_verse_translation_footnotes n
    where n.project_id=p_project and n.verse_id=p_verse
      and not exists (
        select 1 from jsonb_to_recordset(p_notes) as keep(sort_order integer)
        where keep.sort_order=n.sort_order
      );
end $$;

revoke all on function public.studio_save_translation_exact(bigint,text,integer,bigint,text,jsonb,text)
  from public, anon, service_role;
grant execute on function public.studio_save_translation_exact(bigint,text,integer,bigint,text,jsonb,text)
  to authenticated;
