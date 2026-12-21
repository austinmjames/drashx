-- Additive scoped article relocation, with existing IDs and notes preserved.
set local lock_timeout = '2s';
-- Scope columns remain unavailable for direct updates by authenticated users.
create function private.relocate_intro_article(
  p_project bigint, p_id bigint, p_scope text, p_book bigint, p_chapter bigint, p_section bigint
) returns void language plpgsql security definer set search_path='' as $$
declare src public.chapter_intro_articles%rowtype;
        locked public.chapter_intro_articles%rowtype;
        source_lock bigint; destination_lock bigint; next_position integer;
begin
  if auth.uid() is null or not coalesce(private.can_edit(p_project),false) then
    raise exception 'Article move denied' using errcode='42501';
  end if;
  select * into src from public.chapter_intro_articles where id=p_id and project_id=p_project;
  if not found then raise exception 'Article move denied' using errcode='42501'; end if;
  if not coalesce(
    (p_scope='project' and p_book is null and p_chapter is null and p_section is null)
    or (p_scope='book' and p_book is not null and p_chapter is null and p_section is null
      and exists(select 1 from public.books b where b.id=p_book))
    or (p_scope='chapter' and p_book is null and p_chapter is not null and p_section is null
      and exists(select 1 from public.chapters c where c.id=p_chapter))
    or (p_scope='parashah' and p_book is null and p_chapter is null and p_section is not null
      and exists(select 1 from public.sections s where s.id=p_section and s.kind='parashah')),false)
  then raise exception 'Invalid article location' using errcode='22023'; end if;
  if (src.scope,src.book_id,src.chapter_id,src.section_id) is not distinct from
    (p_scope,p_book,p_chapter,p_section) then return; end if;
  -- Match the existing reorder function's scope lock; lock both in stable order
  -- before locking a row so opposing scope moves cannot deadlock each other.
  source_lock:=pg_catalog.hashtextextended(pg_catalog.concat_ws(':','introduction-order',p_project,src.scope,src.book_id,src.chapter_id,src.section_id),0);
  destination_lock:=pg_catalog.hashtextextended(pg_catalog.concat_ws(':','introduction-order',p_project,p_scope,p_book,p_chapter,p_section),0);
  perform pg_catalog.pg_advisory_xact_lock(least(source_lock,destination_lock));
  if source_lock<>destination_lock then perform pg_catalog.pg_advisory_xact_lock(greatest(source_lock,destination_lock)); end if;
  select * into locked from public.chapter_intro_articles where id=p_id and project_id=p_project for update;
  if not found or (locked.scope,locked.book_id,locked.chapter_id,locked.section_id) is distinct from
    (src.scope,src.book_id,src.chapter_id,src.section_id) then
    raise exception 'Article location changed; reload and try again' using errcode='40001';
  end if;
  if not coalesce(private.can_edit(p_project),false) then
    raise exception 'Article move denied' using errcode='42501';
  end if;
  select coalesce(max(a.position),-1)+1 into next_position from public.chapter_intro_articles a
    where a.project_id=p_project and a.scope=p_scope and a.book_id is not distinct from p_book
      and a.chapter_id is not distinct from p_chapter and a.section_id is not distinct from p_section;
  update public.chapter_intro_articles set scope=p_scope, book_id=p_book, chapter_id=p_chapter,
    section_id=p_section, position=next_position where id=p_id and project_id=p_project
      and coalesce(private.can_edit(p_project),false);
  if not found then raise exception 'Article move denied' using errcode='42501'; end if;
end $$;
revoke all on function private.relocate_intro_article(bigint,bigint,text,bigint,bigint,bigint) from public,anon,authenticated;
grant execute on function private.relocate_intro_article(bigint,bigint,text,bigint,bigint,bigint) to authenticated;
create function public.relocate_intro_article(p_project bigint,p_id bigint,p_scope text,p_book bigint,p_chapter bigint,p_section bigint)
returns void language sql security invoker set search_path='' as $$
 select private.relocate_intro_article(p_project,p_id,p_scope,p_book,p_chapter,p_section);
$$;
revoke all on function public.relocate_intro_article(bigint,bigint,text,bigint,bigint,bigint) from public,anon,authenticated;
grant execute on function public.relocate_intro_article(bigint,bigint,text,bigint,bigint,bigint) to authenticated;
