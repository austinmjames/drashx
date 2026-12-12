-- Open outline under a work. books → chapters → verses stays the
-- Tanakh and New Testament spine (commentary still hangs on verses).
-- Other corpora need a depth that spine cannot express. The Talmud is a
-- work, then an edition, an order (seder), a tractate, a chapter, and
-- further divisions under that. sections is an adjacency list: parent_id
-- is null for a root, or another section of the same work. There is no
-- maximum depth. kind is an open token (edition, order, tractate, …).

create table public.sections (
  id bigint generated always as identity primary key,
  work_id bigint not null references public.works (id) on delete cascade,
  parent_id bigint references public.sections (id) on delete cascade,
  kind text not null,
  slug text not null,
  title text not null,
  sort_order integer not null,
  constraint sections_kind_check check (kind ~ '^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$'),
  constraint sections_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint sections_title_check check (char_length(btrim(title)) > 0),
  constraint sections_sort_order_check check (sort_order >= 0),
  constraint sections_sibling_slug_unique unique nulls not distinct (work_id, parent_id, slug),
  constraint sections_sibling_sort_unique unique nulls not distinct (work_id, parent_id, sort_order)
);

create index sections_parent_id_idx on public.sections (parent_id);

create or replace function private.guard_section_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_work bigint;
  cycle_found boolean;
begin
  if new.parent_id is null then
    return new;
  end if;

  if new.parent_id is not distinct from new.id then
    raise exception 'section parent cycle';
  end if;

  select s.work_id into parent_work
  from public.sections s
  where s.id = new.parent_id;

  if parent_work is null then
    raise exception 'parent section not found';
  end if;

  if parent_work <> new.work_id then
    raise exception 'parent section belongs to another work';
  end if;

  with recursive ancestors as (
    select s.id, s.parent_id
    from public.sections s
    where s.id = new.parent_id
    union all
    select s.id, s.parent_id
    from public.sections s
    join ancestors a on s.id = a.parent_id
  )
  select exists (select 1 from ancestors where id = new.id)
  into cycle_found;

  if cycle_found then
    raise exception 'section parent cycle';
  end if;

  return new;
end;
$$;

create trigger sections_guard_parent
  before insert or update of parent_id, work_id on public.sections
  for each row execute function private.guard_section_parent();

revoke all on function private.guard_section_parent() from public;
grant execute on function private.guard_section_parent() to service_role;

grant select on public.sections to anon, authenticated;
grant all on public.sections to service_role;
grant usage, select on sequence public.sections_id_seq to service_role;

alter table public.sections enable row level security;
alter table public.sections force row level security;

create policy sections_select on public.sections
  for select to anon, authenticated
  using (true);
