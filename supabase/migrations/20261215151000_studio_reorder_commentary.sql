-- Reorder exactly the notes on one verse, under the same lock as single-step movement.
create function public.studio_reorder_commentary(p_project bigint, p_verse bigint, p_order bigint[])
returns void
language plpgsql security invoker set search_path = ''
as $$
declare current_ids bigint[];
begin
  if not coalesce(private.can_edit(p_project), false) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_order is null or cardinality(p_order) not between 2 and 500 or array_position(p_order, null) is not null then
    raise exception 'Invalid commentary order' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse, 0));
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
revoke all on function public.studio_reorder_commentary(bigint,bigint,bigint[]) from public, anon;
grant execute on function public.studio_reorder_commentary(bigint,bigint,bigint[]) to authenticated;
