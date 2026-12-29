-- #813: private explicit preferences, isolation and permanent dismiss/snooze.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('81300000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true)$$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'milestone-'||n||'@example.invalid',now() from generate_series(1,4)n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,4)n cross join (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into public.projects(slug,title,owner_id) values ('milestone-one','Milestone one',pg_temp.u(1)),('milestone-two','Milestone two',pg_temp.u(4));
select set_config('test.milestone_project',(select id::text from public.projects where slug='milestone-one'),true);
select set_config('test.milestone_other',(select id::text from public.projects where slug='milestone-two'),true);
insert into public.project_members(project_id,user_id,role,access_level)
 values(current_setting('test.milestone_project')::bigint,pg_temp.u(2),'viewer','admin'),
 (current_setting('test.milestone_project')::bigint,pg_temp.u(3),'viewer','read_only');
do $$ begin
 if has_table_privilege('authenticated','private.project_milestone_preferences','select') or
 has_table_privilege('authenticated','private.project_milestone_preferences','insert') or
 has_function_privilege('anon','public.my_project_due_milestones(bigint)','execute') or
 has_function_privilege('anon','public.set_my_project_milestone_preference(bigint,text,boolean)','execute') then raise exception 'milestone privileges too broad';end if;
end $$;
set local role authenticated;
select pg_temp.act(1);
do $$declare p bigint:=current_setting('test.milestone_project')::bigint; other bigint:=current_setting('test.milestone_other')::bigint;begin
 if jsonb_array_length(public.my_project_due_milestones(p))<>3 then raise exception 'initial preferences unavailable';end if;
 if public.my_project_due_milestones(other) is not null or public.set_my_project_milestone_preference(other,'support',true) then raise exception 'cross-project preference accepted';end if;
 if public.set_my_project_milestone_preference(p,'arbitrary',true) or public.set_my_project_milestone_preference(p,'support',null) then raise exception 'invalid preference accepted';end if;
 if not public.set_my_project_milestone_preference(p,'collaborate',false) then raise exception 'snooze write failed';end if;
 if public.my_project_due_milestones(p)<>'[]'::jsonb then raise exception 'snooze read failed';end if;
 if not public.set_my_project_milestone_preference(p,'collaborate',true) or not public.set_my_project_milestone_preference(p,'collaborate',false) then raise exception 'dismiss/retry failed';end if;
end $$;
select pg_temp.act(2);
do $$declare p bigint:=current_setting('test.milestone_project')::bigint;begin
 if jsonb_array_length(public.my_project_due_milestones(p))<>3 then raise exception 'admin preferences mixed with owner';end if;
 if not public.set_my_project_milestone_preference(p,'support',true) then raise exception 'admin preference failed';end if;
end $$;
select pg_temp.act(3);
do $$declare p bigint:=current_setting('test.milestone_project')::bigint;begin
 if public.my_project_due_milestones(p) is not null or public.set_my_project_milestone_preference(p,'support',true) then raise exception 'viewer allowed';end if;
end $$;
reset role;
update private.project_milestone_preferences set next_prompt_on=(now() at time zone 'UTC')::date-1;
set local role authenticated;select pg_temp.act(1);
do $$declare p bigint:=current_setting('test.milestone_project')::bigint;begin
 if public.my_project_due_milestones(p)<>'["share","support"]'::jsonb then raise exception 'permanent dismiss not retained';end if;
end $$;
select pg_temp.act(2);
do $$declare p bigint:=current_setting('test.milestone_project')::bigint;begin
 if public.my_project_due_milestones(p)<>'["collaborate","share"]'::jsonb then raise exception 'per actor preference not isolated';end if;
end $$;
reset role;
delete from public.project_members where project_id=current_setting('test.milestone_project')::bigint and user_id=pg_temp.u(2);
set local role authenticated;select pg_temp.act(2);
do $$declare p bigint:=current_setting('test.milestone_project')::bigint;begin
 if public.my_project_due_milestones(p) is not null or public.set_my_project_milestone_preference(p,'support',true) then raise exception 'former member allowed';end if;
end $$;
reset role;rollback;
