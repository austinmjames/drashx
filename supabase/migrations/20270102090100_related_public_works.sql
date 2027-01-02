-- AUS-363: Read more under a published work, from other public projects that list their works.
begin;
-- Rank exclusively by the visible approved byline and public passage information. Never infer cross-project
-- account identity from a private author ID, or let hidden/invalid snapshots crowd out visible results.
create function public.list_related_public_works(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 with here as (
  select v.byline,v.book_slug,v.chapter_number,v.project_public_id
   from private.visible_public_works v where v.id=p_public_id
 )
 select coalesce(jsonb_agg(to_jsonb(r)-'place' order by r.place,r.published_at desc,r.id),'[]'::jsonb) from
  (select v.id,v.title,v.reference,v.byline,v.published_at,v.kind,
   case when v.byline=h.byline then 0 when v.book_slug=h.book_slug and v.chapter_number=h.chapter_number then 1
    when v.book_slug=h.book_slug then 2 else 3 end place
   from here h join private.visible_public_works v on v.project_public_id<>h.project_public_id
   join private.project_publications s on s.public_id=v.project_public_id and s.show_public_works
   order by place,v.published_at desc,v.id limit 5) r
$$;
revoke all on function public.list_related_public_works(uuid) from public,anon,authenticated,service_role;
grant execute on function public.list_related_public_works(uuid) to anon,authenticated;
commit;
