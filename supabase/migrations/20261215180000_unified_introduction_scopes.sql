-- Keep existing article and note IDs. Move legacy singleton introductions into
-- the same project-private collection without altering or deleting old rows.
alter table public.chapter_intro_articles
  alter column chapter_id drop not null,
  add column scope text not null default 'chapter',
  add column book_id bigint references public.books(id) on delete restrict,
  add column section_id bigint references public.sections(id) on delete restrict,
  add column position integer not null default 0 check (position >= 0),
  add constraint introduction_scope_matches check (
    (scope='project' and book_id is null and chapter_id is null and section_id is null) or
    (scope='book' and book_id is not null and chapter_id is null and section_id is null) or
    (scope='chapter' and book_id is null and chapter_id is not null and section_id is null) or
    (scope='parashah' and book_id is null and chapter_id is null and section_id is not null)
  );
create index introduction_scope_order on public.chapter_intro_articles(project_id,scope,book_id,chapter_id,section_id,position,id);

insert into public.chapter_intro_articles(project_id,scope,body,body_doc)
select project_id,'project',body,body_doc from public.project_introductions;
insert into public.chapter_intro_articles(project_id,scope,book_id,title,body,body_doc,created_at,updated_at)
select project_id,'book',book_id,nullif(btrim(title),''),body,body_doc,updated_at,updated_at from public.book_introductions;
insert into public.chapter_intro_articles(project_id,scope,section_id,body,body_doc)
select project_id,'parashah',section_id,body,body_doc from public.parashah_introductions;

grant insert(scope,book_id,section_id,position),update(position) on public.chapter_intro_articles to authenticated;

create function public.move_intro_article(p_id bigint, p_step integer default null, p_target bigint default null)
returns void language plpgsql security invoker set search_path='' as $$
declare src public.chapter_intro_articles; ids bigint[]; from_at integer; to_at integer; id_set bigint[];
begin
 select * into src from public.chapter_intro_articles where id=p_id;
 if not found or not coalesce(private.can_edit(src.project_id),false) then
   raise exception 'Introduction move denied' using errcode='42501';
 end if;
 if p_target is null and (p_step is null or p_step not in (-1,1)) then raise exception 'Invalid move'; end if;
 perform pg_advisory_xact_lock(hashtextextended(concat_ws(':','introduction-order',src.project_id,src.scope,src.book_id,src.chapter_id,src.section_id),0));
 select array_agg(a.id order by a.position,a.id) into ids from public.chapter_intro_articles a
 where a.project_id=src.project_id and a.scope=src.scope and a.book_id is not distinct from src.book_id
 and a.chapter_id is not distinct from src.chapter_id and a.section_id is not distinct from src.section_id;
 from_at := array_position(ids,p_id);
 to_at := case when p_target is not null then array_position(ids,p_target) else from_at+p_step end;
 if from_at is null or to_at is null or to_at < 1 or to_at > cardinality(ids) or from_at=to_at then return; end if;
 id_set:=array_remove(ids,p_id);
 id_set:=coalesce(id_set[1:to_at-1],'{}'::bigint[]) || array[p_id] || coalesce(id_set[to_at:cardinality(id_set)],'{}'::bigint[]);
 update public.chapter_intro_articles a set position=(o.ordinality-1)::integer
 from unnest(id_set) with ordinality as o(id,ordinality) where a.id=o.id and a.position<>(o.ordinality-1);
end $$;
revoke all on function public.move_intro_article(bigint,integer,bigint) from public,anon,authenticated;
grant execute on function public.move_intro_article(bigint,integer,bigint) to authenticated;
