-- Claude (#278): let an accepted non-owner member leave a shared project.
-- Not applied to any hosted database from this change; release review applies it.
--
-- Leaving keeps every contribution and its attribution. Removing your own work
-- is a separate, explicit choice (p_remove_work) limited to items whose
-- authorship is recorded and that nobody else's work depends on:
--   * your discussion replies,
--   * your commentary, unless others replied (then it becomes a neutral
--     placeholder so their replies survive),
--   * your introduction notes, with the same placeholder rule.
-- Not removed, and reported instead: project translation text (only the last
-- editor is stored, so earlier authorship cannot be established) and
-- introduction articles (no author is recorded).
--
-- Owners cannot leave. Ownership must first be transferred and accepted (#236),
-- so a project is never left without an owner.
create or replace function public.leave_project(
  p_project_id bigint,
  p_remove_work boolean default false,
  p_dry_run boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  member_role text;
  reply_count integer;
  delete_commentaries bigint[];
  placeholder_commentaries bigint[];
  delete_notes bigint[];
  placeholder_notes bigint[];
  translations_kept integer;
  removed_text constant text := 'This note was removed by its author.';
begin
  if me is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;

  -- Lock the membership so a concurrent role change or removal is seen below.
  select m.role into member_role
  from public.project_members m
  where m.project_id = p_project_id and m.user_id = me
  for update;
  if member_role is null then
    raise exception 'not a project member' using errcode = '42501';
  end if;
  if member_role = 'owner' then
    raise exception 'owners must transfer ownership before leaving' using errcode = '42501';
  end if;

  select count(*) into reply_count
  from public.project_commentary_discussions d
  join public.commentaries c on c.id = d.commentary_id
  where c.project_id = p_project_id and d.author_id = me;

  select
    coalesce(array_agg(c.id) filter (where not has_other_replies), '{}'),
    coalesce(array_agg(c.id) filter (where has_other_replies), '{}')
  into delete_commentaries, placeholder_commentaries
  from (
    select c.id, exists (
      select 1 from public.project_commentary_discussions d
      where d.commentary_id = c.id and d.author_id <> me
    ) as has_other_replies
    from public.commentaries c
    where c.project_id = p_project_id and c.author_id = me
  ) c;

  with recursive mine as (
    select n.id, n.article_id
    from public.chapter_intro_notes n
    join public.chapter_intro_articles a on a.id = n.article_id
    where a.project_id = p_project_id and n.author_id = me
  ), tree as (
    select m.id as root, c.id, c.article_id, c.author_id
    from mine m
    join public.chapter_intro_notes c on c.article_id = m.article_id and c.parent_id = m.id
    union all
    select t.root, c.id, c.article_id, c.author_id
    from tree t
    join public.chapter_intro_notes c on c.article_id = t.article_id and c.parent_id = t.id
  ), blocked as (
    select distinct root from tree where author_id is distinct from me
  )
  select
    coalesce(array_agg(m.id) filter (where b.root is null), '{}'),
    coalesce(array_agg(m.id) filter (where b.root is not null), '{}')
  into delete_notes, placeholder_notes
  from mine m
  left join blocked b on b.root = m.id;

  select count(*) into translations_kept
  from public.project_verse_translations t
  where t.project_id = p_project_id and t.updated_by = me;

  if not p_dry_run then
    if p_remove_work then
      delete from public.project_commentary_discussions d
      using public.commentaries c
      where c.id = d.commentary_id and c.project_id = p_project_id and d.author_id = me;

      delete from public.commentaries where id = any(delete_commentaries);

      delete from public.commentary_footnotes where commentary_id = any(placeholder_commentaries);
      update public.commentaries
      set body = removed_text, title = null, lemma = null, kind = 'note'
      where id = any(placeholder_commentaries);

      delete from public.chapter_intro_notes where id = any(delete_notes);
      update public.chapter_intro_notes
      set body = removed_text, quote = null, author_id = null
      where id = any(placeholder_notes);
    end if;

    delete from public.project_members
    where project_id = p_project_id and user_id = me and role <> 'owner';
    if not found then
      raise exception 'membership changed; try again' using errcode = '40001';
    end if;
  end if;

  return jsonb_build_object(
    'left', not p_dry_run,
    'dry_run', p_dry_run,
    'remove_work', p_remove_work,
    'replies_removed', reply_count,
    'commentaries_removed', cardinality(delete_commentaries),
    'commentaries_placeholdered', cardinality(placeholder_commentaries),
    'intro_notes_removed', cardinality(delete_notes),
    'intro_notes_placeholdered', cardinality(placeholder_notes),
    'translations_not_removed', translations_kept,
    'articles_not_removed', 'authorship is not recorded'
  );
end;
$$;

revoke all on function public.leave_project(bigint, boolean, boolean) from public, anon;
grant execute on function public.leave_project(bigint, boolean, boolean) to authenticated;
