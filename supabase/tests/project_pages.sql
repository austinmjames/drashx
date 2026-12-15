begin;
insert into auth.users(id) values ('77aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('77bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),
 ('77cccccc-cccc-4ccc-cccc-cccccccccccc'),('77dddddd-dddd-4ddd-dddd-dddddddddddd');
insert into public.projects(slug,title,owner_id) values ('pages-fixture','Pages Fixture','77aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
insert into public.project_members(project_id,user_id,role)
select id,'77bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'editor' from public.projects where slug='pages-fixture'
union all
select id,'77cccccc-cccc-4ccc-cccc-cccccccccccc'::uuid,'viewer' from public.projects where slug='pages-fixture';

set local role authenticated;
select set_config('request.jwt.claim.sub','77bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
declare project bigint; first_page bigint; third_page bigint;
begin
 select id into project from public.projects where slug='pages-fixture';
 insert into public.project_pages(project_id,section,kind,position,title)
 values(project,'front','title',0,'One') returning id into first_page;
 insert into public.project_pages(project_id,section,kind,position,title)
 values(project,'front','preface',0,'Two');
 insert into public.project_pages(project_id,section,kind,position,title)
 values(project,'front','dedication',2,'Three') returning id into third_page;
 perform public.move_project_page(project,first_page,1,third_page);
 if (select array_agg(title order by position,id) from public.project_pages where project_id=project)
   <> array['Two','Three','One'] then raise exception 'Book page drag did not relocate the page'; end if;
 perform public.move_project_page(project,first_page,-1);
 if (select position from public.project_pages where id=first_page) <> 1 then raise exception 'Book page move failed'; end if;
 perform public.replace_project_page_footnotes(first_page,'[{"sort_order":1,"body":"First note"}]');
 if (select count(*) from public.project_page_footnotes where page_id=first_page) <> 1 then raise exception 'Footnote write failed'; end if;
end $$;

select set_config('request.jwt.claim.sub','77cccccc-cccc-4ccc-cccc-cccccccccccc',true);
do $$
declare page bigint;
begin
 select id into page from public.project_pages where title='One';
 if page is null then raise exception 'Viewer cannot read project pages'; end if;
 if not exists(select 1 from public.project_page_footnotes where page_id=page) then raise exception 'Viewer cannot read footnotes'; end if;
 update public.project_pages set title='Changed' where id=page;
 if found then raise exception 'Viewer can update project pages'; end if;
 delete from public.project_pages where id=page;
 if found then raise exception 'Viewer can delete project pages'; end if;
 begin
  perform public.replace_project_page_footnotes(page,'[]');
  raise exception 'Viewer can edit footnotes';
 exception when insufficient_privilege then null;
 end;
end $$;

select set_config('request.jwt.claim.sub','77dddddd-dddd-4ddd-dddd-dddddddddddd',true);
do $$ begin
 if exists(select 1 from public.project_pages where title='One') then raise exception 'Outsider can read project pages'; end if;
 if exists(select 1 from public.project_page_footnotes where body='First note') then raise exception 'Outsider can read page footnotes'; end if;
end $$;
rollback;
