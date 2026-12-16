-- Insert a new authored note at an exact gap; legacy append/move calls are unchanged.
begin;
create function private.studio_insert_commentary(
 p_project bigint, p_verse bigint, p_style text, p_title text, p_body text,
 p_document jsonb, p_end bigint, p_notes jsonb, p_previous bigint, p_next bigint
)
returns bigint language plpgsql security definer set search_path=''
as $$
declare
 current_ids bigint[];
 insert_after integer;
 inserted_id bigint;
begin
 if auth.uid() is null or not private.can_read(p_project) then
   raise exception 'Cannot add commentary in this project' using errcode='42501';
 end if;
 -- Support both existing coarse-editor installs and the later granular permission migration.
 if to_regprocedure('private.has_project_permission(bigint,text)') is not null then
   if not private.has_project_permission(p_project,'add_commentary') then
     raise exception 'Cannot add commentary in this project' using errcode='42501';
   end if;
 elsif not coalesce(private.can_edit(p_project),false) then
   raise exception 'Cannot add commentary in this project' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse,0));

 select coalesce(array_agg(s.id order by s.sort_order,s.id),'{}'::bigint[])
 into current_ids
 from (
   select c.id,c.sort_order from public.commentaries c
   where c.project_id=p_project and c.verse_id=p_verse
   order by c.sort_order,c.id for update
 ) s;
 if p_previous is null then
   insert_after := 0;
 else
   insert_after := array_position(current_ids,p_previous);
 end if;
 if insert_after is null or current_ids[insert_after+1] is distinct from p_next then
   raise exception 'Commentary order has changed. Reopen the desired gap.' using errcode='40001';
 end if;
 -- The normal saver rechecks authorship, destination, permissions and the complete note/footnotes.
 inserted_id := public.studio_save_commentary(
   p_project,p_verse,null,p_style,p_title,p_body,p_document,p_end,p_notes
 );
 -- Existing labels can be dense or duplicated. Rewrite only the position labels under the same
 -- lock, preserving the relative order and all authored fields of every existing note.
 update public.commentaries c set sort_order=d.position
 from (
   select seq.id, (seq.ord-1+case when seq.ord>insert_after then 1 else 0 end)::integer as position
   from unnest(current_ids) with ordinality seq(id,ord)
   union all select inserted_id,insert_after
 ) d
 where c.id=d.id and c.project_id=p_project and c.verse_id=p_verse
  and c.sort_order is distinct from d.position;
 return inserted_id;
end $$;
revoke all on function private.studio_insert_commentary(bigint,bigint,text,text,text,jsonb,bigint,jsonb,bigint,bigint)
 from public,anon,authenticated;
grant execute on function private.studio_insert_commentary(bigint,bigint,text,text,text,jsonb,bigint,jsonb,bigint,bigint)
 to authenticated;

create function public.studio_insert_commentary(
 p_project bigint, p_verse bigint, p_style text, p_title text, p_body text,
 p_document jsonb, p_end bigint, p_notes jsonb, p_previous bigint default null,p_next bigint default null
)
returns bigint language sql security invoker set search_path=''
as $$
 select private.studio_insert_commentary(p_project,p_verse,p_style,p_title,p_body,p_document,p_end,p_notes,p_previous,p_next)
$$;
revoke all on function public.studio_insert_commentary(bigint,bigint,text,text,text,jsonb,bigint,jsonb,bigint,bigint)
 from public,anon,authenticated;
grant execute on function public.studio_insert_commentary(bigint,bigint,text,text,text,jsonb,bigint,jsonb,bigint,bigint)
 to authenticated;
commit;
