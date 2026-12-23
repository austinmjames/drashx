-- #417: reviewed public project core identity plus explicitly optional elements.
-- No new gate; existing publication gate stays unchanged/default off.
begin;
alter table private.project_publications
 add column start_date date,
 add column collaborator_count bigint check(collaborator_count >= 0),
 add column progress jsonb,
 add column show_public_works boolean not null default false;
-- Legacy snapshots do not gain new metadata or optional visibility automatically.
create function private.project_public_progress(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 with entries as materialized (
  select verse_id,end_verse_id from public.commentaries where project_id=p_project
 ), covered as (
  select verse_id from entries
  union select v.id from entries e
   join public.verses start_v on start_v.id=e.verse_id
   join public.verses end_v on end_v.id=e.end_verse_id and end_v.chapter_id=start_v.chapter_id
   join public.verses v on v.chapter_id=start_v.chapter_id
    and (v.number,v.suffix)>(start_v.number,start_v.suffix)
    and (v.number,v.suffix)<=(end_v.number,end_v.suffix)
  union select verse_id from public.project_verse_translations where project_id=p_project and is_edited
 )
 select jsonb_build_object('verses',(select count(*) from covered),
  'commentary',(select count(*) from entries),
  'articles',(select count(*) from public.chapter_intro_articles where project_id=p_project))
$$;
revoke all on function private.project_public_progress(bigint) from public,anon,authenticated,service_role;

create or replace function public.my_project_publication(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.project_publication_enabled(),
  'published',coalesce(s.published,false),'public_id',case when private.project_publication_enabled() then s.public_id end,
  'revision',coalesce(s.revision,0),'current_title',p.title,'current_about',p.description,'current_badge',private.project_public_badge(p.id),
  'current_start_date',(p.created_at at time zone 'UTC')::date,
  'current_collaborator_count',(select count(*) from public.project_members m where m.project_id=p.id and m.user_id<>p.owner_id),
  'current_progress',case when private.project_publication_enabled() then private.project_public_progress(p.id) end,
  'published_title',case when s.published then s.title end,'published_about',case when s.published then s.about end,
  'published_badge',case when s.published then s.badge end,
  'published_start_date',case when s.published then s.start_date end,
  'published_collaborator_count',case when s.published then s.collaborator_count end,
  'published_progress',case when s.published then s.progress end,
  'show_public_works',coalesce(s.published and s.show_public_works,false))
 from public.projects p left join private.project_publications s on s.project_id=p.id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id)
$$;
-- Member-only safe link. Before first publication and to non-owner members of
-- private projects, return the same non-identifying preview path.
create function public.my_project_public_page_path(p_project bigint) returns text
language sql stable security definer set search_path='' as $$
 select case when private.project_publication_enabled() and s.public_id is not null
  and (p.owner_id=auth.uid() or (s.published and s.consented_by=p.owner_id and s.consented_at is not null))
 then '/published-projects/'||s.public_id::text else '/published-projects/private' end
 from public.projects p left join private.project_publications s on s.project_id=p.id
 where p.id=p_project and auth.uid() is not null and private.can_read(p.id) and private.identity_card_actor_allowed()
$$;
revoke all on function public.my_project_public_page_path(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_public_page_path(bigint) to authenticated;

create function public.set_my_project_publication_details(p_project bigint,p_revision bigint,p_title text,p_about text,p_badge jsonb,
 p_start_date date,p_collaborator_count bigint,p_progress jsonb,p_show_public_works boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); project public.projects%rowtype; oldrow private.project_publications%rowtype; actual_badge jsonb;
 current_count bigint; current_progress jsonb;
begin
 if caller is null or not private.identity_card_actor_allowed() or p_revision is null or p_revision<0 or p_show_public_works is null then return false;end if;
 select * into project from public.projects where id=p_project and owner_id=caller for no key update;
 if not found or not private.is_owner(p_project) then return false; end if;
 if not private.project_publication_enabled() or not exists(select 1 from auth.users u where u.id=caller
  and (nullif(to_jsonb(u)->>'email_confirmed_at','') is not null or nullif(to_jsonb(u)->>'phone_confirmed_at','') is not null))
  or not public.has_current_legal_acceptance(caller) then return false;end if;
 perform 1 from public.project_badges where project_id=p_project for share;
 actual_badge:=private.project_public_badge(p_project);
 select count(*) into current_count from public.project_members where project_id=p_project and user_id<>caller;
 if p_progress is not null then current_progress:=private.project_public_progress(p_project); end if;
 if p_title is distinct from project.title or p_about is distinct from project.description or p_badge is distinct from actual_badge
  or p_start_date is distinct from (project.created_at at time zone 'UTC')::date or p_collaborator_count is distinct from current_count
  or p_progress is distinct from current_progress
  or char_length(btrim(project.title)) not between 1 and 200 or char_length(project.description)>2000 then return false;end if;
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found then
  if p_revision<>0 then return false;end if;
  insert into private.project_publications(project_id,published,revision,title,about,badge,consented_by,consented_at,start_date,collaborator_count,progress,show_public_works)
  values(p_project,true,1,project.title,project.description,actual_badge,caller,now(),p_start_date,current_count,current_progress,p_show_public_works);
 else
  if oldrow.revision<>p_revision then return false;end if;
  update private.project_publications set published=true,revision=revision+1,title=project.title,about=project.description,badge=actual_badge,
   consented_by=caller,consented_at=now(),start_date=p_start_date,collaborator_count=current_count,progress=current_progress,show_public_works=p_show_public_works
   where project_id=p_project;
 end if;
 return true;
end $$;
revoke all on function public.set_my_project_publication_details(bigint,bigint,text,text,jsonb,date,bigint,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_publication_details(bigint,bigint,text,text,jsonb,date,bigint,jsonb,boolean) to authenticated;

-- Old clients may still withdraw during rollback, but cannot publish newly
-- required metadata without reviewing it through the new checked function.
create or replace function public.set_my_project_publication(p_project bigint,p_publish boolean,p_revision bigint,p_title text,p_about text,p_badge jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); project public.projects%rowtype; oldrow private.project_publications%rowtype;
begin
 if caller is null or not private.identity_card_actor_allowed() or p_publish is distinct from false or p_revision is null or p_revision<0 then return false;end if;
 select * into project from public.projects where id=p_project and owner_id=caller for no key update;
 if not found or not private.is_owner(p_project) then return false;end if;
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found then return p_revision=0;end if;
 if oldrow.revision<>p_revision then return false;end if;
 update private.project_publications set published=false,revision=revision+1,title='',about='',badge=null,consented_by=null,consented_at=null,
  start_date=null,collaborator_count=null,progress=null,show_public_works=false where project_id=p_project;
 return true;
end $$;
create or replace function private.hide_publication_on_owner_transfer() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.owner_id is distinct from new.owner_id then
  update private.project_publications set published=false,revision=revision+1,title='',about='',badge=null,consented_by=null,consented_at=null,
   start_date=null,collaborator_count=null,progress=null,show_public_works=false where project_id=new.id;
 end if;
 return new;
end $$;
create or replace function public.read_published_project(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('public_id',s.public_id,'title',s.title,'about',s.about,'badge',s.badge,
  'start_date',s.start_date,'collaborator_count',s.collaborator_count,'progress',s.progress,'show_public_works',s.show_public_works)
 from private.project_publications s join public.projects p on p.id=s.project_id
 where s.public_id=p_public_id and s.published and s.consented_by=p.owner_id and s.consented_at is not null and private.project_publication_enabled()
$$;
-- This toggle affects only discovery on the project page. Separately
-- consented work URLs retain their existing independent publication rules.
create or replace function public.list_public_project_works(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(w) order by w.published_at desc,w.id),'[]'::jsonb) from (
 select id,title,reference,byline,published_at,kind from private.visible_public_works
 where project_public_id=p_public_id and exists(select 1 from private.project_publications s
  where s.public_id=p_public_id and s.published and s.show_public_works)
 order by published_at desc,id limit 200) w
$$;
commit;
