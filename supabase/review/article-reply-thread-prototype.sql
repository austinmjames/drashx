-- #413 article counterpart, local disposable schema only.
-- Existing parent_id is the immediate target; retain IDs and existing quotes.
begin;
alter table public.chapter_intro_notes add column thread_root_id bigint;

-- The historical UI allowed only a root as parent, but the original table
-- allowed deeper same-article inserts through the API. Backfill every valid
-- historical chain; abort on an orphan/cycle rather than re-parenting content.
with recursive ancestry as (
  select n.id,n.article_id,n.id as root_id
  from public.chapter_intro_notes n where n.parent_id is null
  union all
  select n.id,n.article_id,a.root_id from public.chapter_intro_notes n
  join ancestry a on a.article_id=n.article_id and a.id=n.parent_id
)
update public.chapter_intro_notes n set thread_root_id=a.root_id
from ancestry a where a.id=n.id and a.article_id=n.article_id and n.parent_id is not null;
do $$ begin
  if exists(select 1 from public.chapter_intro_notes where parent_id is not null and thread_root_id is null) then
    raise exception 'Article discussion ancestry requires review before migration' using errcode='22023';
  end if;
end $$;

-- Original note-level FK cascade is incompatible with preserving another
-- person's descendants. Keep the article-level FK cascade and enforce local
-- parent validity on insertion. No new delete/update client permissions.
alter table public.chapter_intro_notes
  drop constraint chapter_intro_notes_article_id_parent_id_fkey,
  add constraint article_reply_thread_shape check(
    (parent_id is null and thread_root_id is null) or
    (parent_id is not null and thread_root_id is not null and parent_id>0
      and thread_root_id>0 and parent_id<>id and thread_root_id<>id)
  );

create function private.guard_article_reply_thread() returns trigger
language plpgsql security invoker set search_path=''
as $$
declare parent record;
begin
  if tg_op='UPDATE' then
    if new.parent_id is distinct from old.parent_id
      or new.thread_root_id is distinct from old.thread_root_id
      or new.id is distinct from old.id or new.article_id is distinct from old.article_id
      or (new.author_id is distinct from old.author_id and new.author_id is not null) then
      raise exception 'Article reply thread identity cannot be changed' using errcode='42501';
    end if;
    -- Existing auth-user deletion may null the author_id: preserve anonymity.
    return new;
  end if;
  if new.thread_root_id is not null then
    raise exception 'Thread root is derived from the immediate parent' using errcode='22023';
  end if;
  if new.parent_id is null then return new; end if;
  if new.parent_id=new.id then raise exception 'A reply cannot target itself' using errcode='22023'; end if;
  select n.id,n.thread_root_id into parent from public.chapter_intro_notes n
  where n.id=new.parent_id and n.article_id=new.article_id;
  if not found then raise exception 'Reply target is unavailable in this article' using errcode='22023'; end if;
  new.thread_root_id:=coalesce(parent.thread_root_id,parent.id);
  return new;
end $$;
revoke all on function private.guard_article_reply_thread() from public,anon,authenticated;
create trigger article_reply_thread_guard before insert or update on public.chapter_intro_notes
for each row execute function private.guard_article_reply_thread();
create index article_reply_thread_root_order_idx on public.chapter_intro_notes
  (article_id,thread_root_id,created_at,id) where thread_root_id is not null;
commit;
