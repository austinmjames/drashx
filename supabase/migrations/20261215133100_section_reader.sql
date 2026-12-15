-- Extend the existing outline instead of adding another tree or changing verses.
-- A compound edge also guards work_id changes on a parent that has children.
alter table public.sections
  add constraint sections_work_id_id_unique unique (work_id, id);

alter table public.sections
  drop constraint sections_parent_id_fkey,
  add constraint sections_same_work_parent_fkey
    foreign key (work_id, parent_id)
    references public.sections (work_id, id) on delete cascade;

create table public.section_texts (
  section_id bigint not null references public.sections (id) on delete cascade,
  language_code text not null
    check (language_code ~ '^[a-z]{2,8}(-[a-z0-9]{1,8})*$'),
  direction text not null check (direction in ('ltr', 'rtl')),
  body text not null check (char_length(btrim(body)) > 0),
  primary key (section_id, language_code)
);

alter table public.section_texts enable row level security;
alter table public.section_texts force row level security;
revoke all on public.section_texts from public, anon, authenticated;
grant select on public.section_texts to anon, authenticated;
grant all on public.section_texts to service_role;
create policy section_texts_select on public.section_texts for select to anon, authenticated using (true);

-- Resolve the full ancestor trail in one request. Each step uses the
-- (work_id, parent_id, slug) key. A partial match is not a successful route.
create function public.read_section_path(p_work_id bigint, p_slugs text[])
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with recursive walk(depth, id, slug, title, kind) as (
    select 1, s.id, s.slug, s.title, s.kind
    from public.sections s
    where s.work_id = p_work_id and s.parent_id is null and s.slug = p_slugs[1]
    union all
    select w.depth + 1, s.id, s.slug, s.title, s.kind
    from walk w
    join public.sections s on s.parent_id = w.id and s.work_id = p_work_id
    where s.slug = p_slugs[w.depth + 1]
  )
  select coalesce(jsonb_agg(to_jsonb(w) order by w.depth), '[]'::jsonb)
  from walk w
  where exists (select 1 from walk final_node where final_node.depth = cardinality(p_slugs));
$$;

revoke all on function public.read_section_path(bigint, text[]) from public;
grant execute on function public.read_section_path(bigint, text[]) to anon, authenticated, service_role;
