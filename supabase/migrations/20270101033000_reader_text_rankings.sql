-- #59/#60/#61: each reader's own order of editions, per book category and, if they like, per project.
-- It names editions only. It never changes a text, a project's working translation or what others see.
-- Up to five different editions, each named by a short slug.
create function private.is_edition_order(p text[]) returns boolean language sql immutable set search_path='' as $$
 select cardinality(p)=0 or coalesce(array_ndims(p)=1 and cardinality(p)<=5
  and (select bool_and(e is not null and char_length(e)<=80 and e~'^[a-z0-9]+(-[a-z0-9]+)*$') and count(distinct e)=count(*) from unnest(p) e),false)$$;
revoke all on function private.is_edition_order(text[]) from public,anon,authenticated;
create table public.reader_text_rankings(
 id bigint generated always as identity primary key,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 project_id bigint references public.projects(id) on delete cascade,
 category text not null check(char_length(category)<=80 and category~'^[a-z0-9]+(-[a-z0-9]+)*$'),
 kind text not null check(kind in ('translation','original')),
 editions text[] not null check(private.is_edition_order(editions)),
 revision bigint not null default 1,
 updated_at timestamptz not null default now(),
 unique nulls not distinct(user_id,project_id,category,kind)
);
create index reader_text_rankings_project_idx on public.reader_text_rankings(project_id) where project_id is not null;
alter table public.reader_text_rankings enable row level security;
revoke all on public.reader_text_rankings from public,anon,authenticated;
grant select on public.reader_text_rankings to authenticated;
create policy reader_text_rankings_select on public.reader_text_rankings for select to authenticated
 using(user_id=(select auth.uid()) and (project_id is null or private.can_read(project_id)));

-- The only way to write. A save names the revision it was based on (0 for a first save). A late or repeated
-- request based on an older one changes nothing and gets the order that is saved now.
create function public.save_my_text_ranking(p_project bigint,p_category text,p_kind text,p_editions text[],p_revision bigint)
returns table(saved boolean,revision bigint,editions text[]) language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare me uuid:=(select auth.uid()); now_saved public.reader_text_rankings;
begin
 if me is null or (p_project is not null and private.can_read(p_project) is not true) then raise exception 'Not allowed' using errcode='42501'; end if;
 if p_revision=0 then
  insert into public.reader_text_rankings(user_id,project_id,category,kind,editions) values(me,p_project,p_category,p_kind,p_editions)
   on conflict(user_id,project_id,category,kind) do nothing returning * into now_saved;
 else
  update public.reader_text_rankings r set editions=p_editions,revision=r.revision+1,updated_at=now()
   where r.user_id=me and r.project_id is not distinct from p_project and r.category=p_category and r.kind=p_kind and r.revision=p_revision returning * into now_saved;
 end if;
 if found then return query select true,now_saved.revision,now_saved.editions; return; end if;
 return query select r.editions=p_editions,r.revision,r.editions from public.reader_text_rankings r
  where r.user_id=me and r.project_id is not distinct from p_project and r.category=p_category and r.kind=p_kind;
end$$;
revoke all on function public.save_my_text_ranking(bigint,text,text,text[],bigint) from public,anon;
grant execute on function public.save_my_text_ranking(bigint,text,text,text[],bigint) to authenticated;
