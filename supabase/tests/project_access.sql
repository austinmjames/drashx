-- Runs after schema and scripture fixtures, with fictional accounts only.
begin;
insert into public.projects(slug,title,owner_id)
values ('project-access-fixture','Project access fixture','11111111-1111-4111-8111-111111111111');
select set_config('drashx.access_fixture',id::text,true)
from public.projects where slug='project-access-fixture';
insert into public.project_members(project_id,user_id,role,access_level,permissions)
select current_setting('drashx.access_fixture')::bigint, actor::uuid, role, preset, permissions
from (values
 ('22222222-2222-4222-8222-222222222222','editor',null::text,'{}'::text[]),
 ('44444444-4444-4444-8444-444444444444','viewer','reply_only','{}'::text[]),
 ('55555555-5555-4555-8555-555555555555','viewer','admin','{}'::text[]),
 ('66666666-6666-4666-8666-666666666666','viewer','custom',array['edit_translation'])
) as actors(actor,role,preset,permissions);
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select public.studio_save_commentary(current_setting('drashx.access_fixture')::bigint,id,null,'lemma','Permission note',
  'Original', '{"type":"doc","content":[]}',null,'[]')
from public.verses where osis_id='Gen.1.1';
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$ declare pid bigint:=current_setting('drashx.access_fixture')::bigint; begin
  if private.can_edit(pid) or private.has_project_permission(pid,'edit_translation')
    or private.has_project_permission(pid,'resolve_replies') then
    raise exception 'Consultant unexpectedly has editing or resolution rights';
  end if;
end $$;
insert into public.project_commentary_discussions(commentary_id,author_id,body)
select id,auth.uid(),'Consultant reply' from public.commentaries where title='Permission note';
update public.project_commentary_discussions set body='Consultant edit' where body='Consultant reply';
do $$ begin
  if not exists(select 1 from public.project_commentary_discussions where body='Consultant edit')
    then raise exception 'Consultant own edit failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
update public.project_commentary_discussions set resolved_at=now() where body='Consultant edit';
do $$ begin
  if private.project_post_access(current_setting('drashx.access_fixture')::bigint,
    '44444444-4444-4444-8444-444444444444'::uuid,'edit_replies')
  then raise exception 'Editor unexpectedly has another author’s reply editing rights'; end if;
end $$;
do $$ begin
  if not exists(select 1 from public.project_commentary_discussions where body='Consultant edit' and resolved_at is not null)
    then raise exception 'Commentary author resolution failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','66666666-6666-4666-8666-666666666666',true);
select public.save_project_english(current_setting('drashx.access_fixture')::bigint,'genesis',1,id,'Custom translation')
from public.verses where osis_id='Gen.1.1';
do $$ begin
  if not exists(select 1 from public.project_verse_translations where body='Custom translation')
    then raise exception 'Custom translation update failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',true);
update public.commentaries set body='Moderated commentary' where title='Permission note';
update public.project_commentary_discussions set body='Moderated reply',resolved_at=null where body='Consultant edit';
do $$ begin
  if not exists(select 1 from public.commentaries where body='Moderated commentary')
    or not exists(select 1 from public.project_commentary_discussions where body='Moderated reply' and resolved_at is null)
    then raise exception 'Project admin moderation failed'; end if;
end $$;
delete from public.commentaries where title='Permission note';
do $$ begin
  if exists(select 1 from public.project_commentary_discussions where body='Moderated reply')
    then raise exception 'Admin thread removal failed'; end if;
end $$;
rollback;
