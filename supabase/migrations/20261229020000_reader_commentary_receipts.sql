-- #227: private, account-bound read receipts for shared project commentary.
-- No public profile fields, notifications, content edits, or analytics.
begin;
create table private.reader_commentary_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  commentary_id bigint not null references public.commentaries(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key(user_id,commentary_id)
);
create index reader_commentary_receipts_commentary_idx on private.reader_commentary_receipts(commentary_id);
alter table private.reader_commentary_receipts enable row level security;
revoke all on private.reader_commentary_receipts from public,anon,authenticated,service_role;
grant select,insert(user_id,commentary_id) on private.reader_commentary_receipts to authenticated;
create policy reader_commentary_receipt_own_read on private.reader_commentary_receipts for select to authenticated
using(user_id=(select auth.uid()) and exists(select 1 from public.commentaries c where c.id=commentary_id and private.can_read(c.project_id)));
create policy reader_commentary_receipt_own_insert on private.reader_commentary_receipts for insert to authenticated
with check(user_id=(select auth.uid()) and exists(select 1 from public.commentaries c where c.id=commentary_id and c.author_id<>(select auth.uid()) and private.can_read(c.project_id)));

-- One authorized chapter query, returning only IDs of accessible colleague notes.
-- No private account or text projection. RLS remains in effect.
create function public.reader_chapter_commentary_unread(p_project bigint,p_chapter bigint)
returns table(commentary_id bigint) language sql stable security invoker set search_path=''
as $$
  select c.id from public.commentaries c join public.verses v on v.id=c.verse_id
  where auth.uid() is not null and private.can_read(p_project)
    and c.project_id=p_project and v.chapter_id=p_chapter and c.author_id<>auth.uid()
    and not exists(select 1 from private.reader_commentary_receipts r where r.user_id=auth.uid() and r.commentary_id=c.id)
  order by c.id
$$;
revoke all on function public.reader_chapter_commentary_unread(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.reader_chapter_commentary_unread(bigint,bigint) to authenticated;

-- Mark exactly the rendered IDs supplied by the authenticated caller. Never
-- mark a whole verse/chapter, including new rows arriving during the request.
-- Reject mixed projects, verses, own notes, duplicate IDs and invalid arrays.
-- A repeat is safe; the original server timestamp is retained.
create function public.mark_reader_commentaries_read(p_project bigint,p_chapter bigint,p_verse bigint,p_commentary_ids bigint[])
returns bigint[] language plpgsql security invoker set search_path=''
as $$
declare caller uuid:=auth.uid(); allowed bigint[];
begin
  if caller is null or not private.can_read(p_project) or p_commentary_ids is null
    or cardinality(p_commentary_ids) not between 1 and 100
    or array_position(p_commentary_ids,null) is not null then return null; end if;
  select array_agg(c.id order by c.id) into allowed
    from public.commentaries c join public.verses v on v.id=c.verse_id
    where c.id=any(p_commentary_ids) and c.project_id=p_project and v.id=p_verse and v.chapter_id=p_chapter and c.author_id<>caller;
  if coalesce(cardinality(allowed),0)<>cardinality(p_commentary_ids) then return null; end if;
  insert into private.reader_commentary_receipts(user_id,commentary_id) select caller,unnest(allowed)
    on conflict(user_id,commentary_id) do nothing;
  return allowed;
end $$;
revoke all on function public.mark_reader_commentaries_read(bigint,bigint,bigint,bigint[]) from public,anon,authenticated,service_role;
grant execute on function public.mark_reader_commentaries_read(bigint,bigint,bigint,bigint[]) to authenticated;
commit;
