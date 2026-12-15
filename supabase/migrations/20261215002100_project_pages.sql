create table public.project_pages (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects(id) on delete cascade,
  section text not null check (section in ('front','back')),
  position integer not null check (position >= 0),
  kind text not null check (kind in ('title','copyright','dedication','author','preface','translator-introduction','commentary-introduction','how-to','abbreviations','acknowledgments','appendix','glossary','bibliography','index','custom')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  content jsonb not null default '{"type":"doc","content":[]}',
  include_in_export boolean not null default true,
  start_on_recto boolean not null default true,
  source_article_id bigint unique references public.articles(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  check ((content->>'type' = 'doc' and jsonb_typeof(content->'content') = 'array') is true)
);
create index project_pages_order on public.project_pages(project_id, section, position, id);

create table public.project_page_footnotes (
  id bigint generated always as identity primary key,
  page_id bigint not null references public.project_pages(id) on delete cascade,
  sort_order integer not null check (sort_order > 0),
  body text not null check (char_length(btrim(body)) > 0),
  unique(page_id, sort_order)
);

insert into public.project_pages(project_id, section, position, kind, title, content, source_article_id, updated_by, updated_at)
select project_id,'back', (row_number() over(partition by project_id order by sort_order,id)-1)::integer,
 'appendix', left(btrim(title),160),
 jsonb_build_object('type','doc','content',jsonb_build_array(
   jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',body))))),
 id,author_id,updated_at
from public.articles;

insert into public.project_page_footnotes(page_id,sort_order,body)
select p.id,n.sort_order,n.body from public.article_footnotes n
join public.project_pages p on p.source_article_id=n.article_id;

create trigger project_pages_touch before update on public.project_pages
for each row execute function private.touch_updated_at();
alter table public.project_pages enable row level security;
alter table public.project_page_footnotes enable row level security;
revoke all on public.project_pages,public.project_page_footnotes from anon,public;
grant select,insert,update,delete on public.project_pages,public.project_page_footnotes to authenticated;
grant usage on sequence public.project_pages_id_seq,public.project_page_footnotes_id_seq to authenticated;
create policy project_pages_read on public.project_pages for select to authenticated using(private.can_read(project_id));
create policy project_pages_add on public.project_pages for insert to authenticated with check(private.can_edit(project_id));
create policy project_pages_change on public.project_pages for update to authenticated using(private.can_edit(project_id)) with check(private.can_edit(project_id));
create policy project_pages_delete on public.project_pages for delete to authenticated using(private.can_edit(project_id));
create policy page_notes_read on public.project_page_footnotes for select to authenticated
using(exists(select 1 from public.project_pages p where p.id=page_id and private.can_read(p.project_id)));
create policy page_notes_write on public.project_page_footnotes for all to authenticated
using(exists(select 1 from public.project_pages p where p.id=page_id and private.can_edit(p.project_id)))
with check(exists(select 1 from public.project_pages p where p.id=page_id and private.can_edit(p.project_id)));

-- An advisory lock serializes list changes; invoker permissions still apply.
create function public.move_project_page(p_project bigint,p_page bigint,p_step integer,p_target bigint default null)
returns void language plpgsql security invoker set search_path='' as $$
declare a public.project_pages; b public.project_pages;
begin
 if not coalesce(private.can_edit(p_project),false) or (p_target is null and p_step not in (-1,1)) then
  raise exception 'Book page move denied' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('project-pages:' || p_project, 0));
 select * into a from public.project_pages where id=p_page and project_id=p_project;
 if not found then raise exception 'Book page not found'; end if;
 if p_target is not null then
  select * into b from public.project_pages where id=p_target and project_id=p_project and section=a.section and id<>a.id;
 else
 select staged.* into b from public.project_pages staged
 where staged.project_id=p_project and staged.section=a.section
 and ((p_step=-1 and (staged.position,staged.id)<(a.position,a.id))
   or (p_step=1 and (staged.position,staged.id)>(a.position,a.id)))
 order by (case when p_step=1 then staged.position end) asc, (case when p_step=1 then staged.id end) asc,
 (case when p_step=-1 then staged.position end) desc, (case when p_step=-1 then staged.id end) desc limit 1;
 end if;
 if not found then return; end if;
 -- Shift the range between source and target, preserving intermediate order.
 with ordered as (
  select id,(row_number() over(order by position,id)-1)::integer as slot
  from public.project_pages where project_id=p_project and section=a.section
 ), swapped as (
  select o.id,case when o.id=a.id then dst.slot
      when src.slot<dst.slot and o.slot>src.slot and o.slot<=dst.slot then o.slot-1
      when src.slot>dst.slot and o.slot<src.slot and o.slot>=dst.slot then o.slot+1
      else o.slot end as slot
  from ordered o cross join ordered src cross join ordered dst
  where src.id=a.id and dst.id=b.id
 )
 update public.project_pages p set position=s.slot,updated_by=auth.uid()
 from swapped s where p.id=s.id and p.position<>s.slot;
end $$;
revoke all on function public.move_project_page(bigint,bigint,integer,bigint) from public,anon;
grant execute on function public.move_project_page(bigint,bigint,integer,bigint) to authenticated;

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.project_pages,public.project_page_footnotes;
 end if;
end $$;

create function public.replace_project_page_footnotes(p_page bigint,p_notes jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.project_pages where id=p_page and private.can_edit(project_id)) then
  raise exception 'Book page footnote edit denied' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('project-page-notes:' || p_page, 0));
 delete from public.project_page_footnotes where page_id=p_page;
 insert into public.project_page_footnotes(page_id,sort_order,body)
 select p_page,n.sort_order,n.body from jsonb_to_recordset(p_notes) n(sort_order integer,body text);
end $$;
revoke all on function public.replace_project_page_footnotes(bigint,jsonb) from public,anon;
grant execute on function public.replace_project_page_footnotes(bigint,jsonb) to authenticated;
