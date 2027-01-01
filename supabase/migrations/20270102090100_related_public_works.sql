-- AUS-363: "Read more" under a published work, from other public projects that list their works.
begin;
-- Nearest first: the same credited author, the same chapter, the same book, then the newest.
-- An author counts only when both works show the same byline. Otherwise an unsigned work would be tied to a signed one.
create function public.list_related_public_works(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 with here as (select w.author_id,v.byline,v.book_slug,v.chapter_number,w.project_id from private.visible_public_works v join private.work_publications w on w.id=v.id where v.id=p_public_id),
 -- Ranked before the visibility rules run, so a page never checks every published work.
 near as (select w.id,case when w.author_id=h.author_id and w.byline=h.byline then 0 when w.book_slug=h.book_slug and w.chapter_number=h.chapter_number then 1 when w.book_slug=h.book_slug then 2 else 3 end place
  from here h join private.work_publications w on w.project_id<>h.project_id and w.status='published' join private.project_publications s on s.project_id=w.project_id and s.published and s.show_public_works
  order by place,w.published_at desc,w.id limit 60)
 select coalesce(jsonb_agg(to_jsonb(r)-'place' order by r.place,r.published_at desc,r.id),'[]'::jsonb) from
  (select v.id,v.title,v.reference,v.byline,v.published_at,v.kind,n.place from near n join private.visible_public_works v on v.id=n.id order by n.place,v.published_at desc,v.id limit 5) r
$$;
revoke all on function public.list_related_public_works(uuid) from public,anon,authenticated,service_role;
grant execute on function public.list_related_public_works(uuid) to anon,authenticated;
commit;
