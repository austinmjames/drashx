-- #413 review-only prototype: apply only to disposable local PostgreSQL.
-- Not a migration and not a production feature flag. The API, rendering,
-- article discussions and notification changes must be separately integrated.
begin;
alter table public.project_commentary_discussions
  add column reply_to_id bigint,
  add column thread_root_id bigint,
  add constraint commentary_reply_thread_shape check (
    (reply_to_id is null and thread_root_id is null) or
    (reply_to_id is not null and thread_root_id is not null and reply_to_id>0
      and thread_root_id>0 and reply_to_id<>id and thread_root_id<>id)
  );

-- No cascading self references: when a reply is deleted by its authorized
-- author, structural IDs remain on descendants for neutral tombstones.
-- New links must nonetheless point to an existing visible same-note reply.
create function private.guard_commentary_reply_thread() returns trigger
language plpgsql security invoker set search_path=''
as $$
declare parent record;
begin
  if tg_op='UPDATE' then
    if new.reply_to_id is distinct from old.reply_to_id
        or new.thread_root_id is distinct from old.thread_root_id
        or new.commentary_id is distinct from old.commentary_id
        or new.author_id is distinct from old.author_id
        or new.id is distinct from old.id then
      raise exception 'Reply thread identity cannot be changed' using errcode='42501';
    end if;
    return new;
  end if;
  if new.thread_root_id is not null then
    raise exception 'Thread root is derived from the immediate parent' using errcode='22023';
  end if;
  if new.reply_to_id is null then return new; end if;
  if new.reply_to_id=new.id then raise exception 'A reply cannot target itself' using errcode='22023'; end if;
  select d.id,d.thread_root_id into parent
  from public.project_commentary_discussions d
  where d.id=new.reply_to_id and d.commentary_id=new.commentary_id;
  if not found then
    raise exception 'Reply target is unavailable in this discussion' using errcode='22023';
  end if;
  new.thread_root_id:=coalesce(parent.thread_root_id,parent.id);
  return new;
end $$;
revoke all on function private.guard_commentary_reply_thread() from public,anon,authenticated;
create trigger discussion_thread_identity_guard
before insert or update on public.project_commentary_discussions
for each row execute function private.guard_commentary_reply_thread();

-- Existing RLS continues to govern authorship, project membership, read,
-- edit, resolve and delete. Client can supply the immediate parent only.
grant insert(reply_to_id) on public.project_commentary_discussions to authenticated;
create index discussion_thread_root_order_idx on public.project_commentary_discussions
  (commentary_id,thread_root_id,created_at,id) where thread_root_id is not null;
commit;
