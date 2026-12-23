-- #72: Map authorized project commentary IDs to *currently visible* public
-- snapshots. The public route itself still revalidates visibility.
begin;
create function public.project_published_commentary_links(p_project bigint,p_chapter bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is not null and private.can_read(p_project) then coalesce(jsonb_agg(
   jsonb_build_object('commentary_id',c.id,'public_id',w.id) order by c.id),'[]'::jsonb) else '[]'::jsonb end
 from private.visible_public_works w
 join private.work_publications s on s.id=w.id
 join public.commentaries c on c.id=s.commentary_id
 join public.verses v on v.id=c.verse_id
 where s.project_id=p_project and c.project_id=p_project and v.chapter_id=p_chapter
$$;
revoke all on function public.project_published_commentary_links(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_published_commentary_links(bigint,bigint) to authenticated;
commit;
