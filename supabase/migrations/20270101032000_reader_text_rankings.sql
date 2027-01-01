-- #59/#60/#61: each reader's own order of editions, per book category and, if they like, per project.
-- It names editions only. It never changes a text, a project's working translation or what others see.
create table public.reader_text_rankings(
 id bigint generated always as identity primary key,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 project_id bigint references public.projects(id) on delete cascade,
 category text not null check(char_length(category)<=80 and category~'^[a-z0-9]+(-[a-z0-9]+)*$'),
 kind text not null check(kind in ('translation','original')),
 editions text[] not null check(cardinality(editions)<=5 and array_position(editions,null) is null
  and array_to_string(editions,',')~'^([a-z0-9]+(-[a-z0-9]+)*(,[a-z0-9]+(-[a-z0-9]+)*)*)?$'),
 updated_at timestamptz not null default now(),
 unique nulls not distinct(user_id,project_id,category,kind)
);
create index reader_text_rankings_project_idx on public.reader_text_rankings(project_id) where project_id is not null;
alter table public.reader_text_rankings enable row level security;
revoke all on public.reader_text_rankings from public,anon,authenticated;
grant select,insert,update on public.reader_text_rankings to authenticated;
create policy reader_text_rankings_select on public.reader_text_rankings for select to authenticated
 using(user_id=(select auth.uid()) and (project_id is null or private.can_read(project_id)));
create policy reader_text_rankings_insert on public.reader_text_rankings for insert to authenticated
 with check(user_id=(select auth.uid()) and (project_id is null or private.can_read(project_id)));
create policy reader_text_rankings_update on public.reader_text_rankings for update to authenticated
 using(user_id=(select auth.uid()) and (project_id is null or private.can_read(project_id)))
 with check(user_id=(select auth.uid()) and (project_id is null or private.can_read(project_id)));
