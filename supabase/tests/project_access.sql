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
do $$ declare
 note_id bigint:=(select id from public.commentaries where title='Permission note');
 pid bigint:=current_setting('drashx.access_fixture')::bigint;
 v bigint:=(select id from public.verses where osis_id='Gen.1.1');
 other_id bigint;
begin
 perform public.studio_save_commentary(pid,v,note_id,'lemma','Permission note','Admin revised commentary','{"type":"doc"}',null,'[]');
 -- Reopening is its own step (#449).
 update public.project_commentary_discussions set resolved_at=null where body='Consultant edit';
 update public.project_commentary_discussions set body='Admin revised reply' where body='Consultant edit';
 if not exists(select 1 from public.commentaries where id=note_id and body='Admin revised commentary'
   and author_id='22222222-2222-4222-8222-222222222222') then raise exception 'Admin edit changed or failed to preserve commentary authorship'; end if;
 if not exists(select 1 from public.project_commentary_discussions where body='Admin revised reply' and resolved_at is null
   and author_id='44444444-4444-4444-8444-444444444444') then raise exception 'Admin reply editing or original attribution failed'; end if;
 other_id:=public.studio_save_commentary(pid,v,null,'lemma','Admin own note','Admin authored','{"type":"doc"}',null,'[]');
 perform public.studio_reorder_commentary(pid,v,array[other_id,note_id]);
 if (select array_agg(id order by sort_order,id) from public.commentaries where project_id=pid and verse_id=v)
   is distinct from array[other_id,note_id] then raise exception 'Admin mixed-author reorder failed'; end if;
end $$;

reset role;
-- The existing author can still edit after a role change. Create is separate.
update public.project_members set role='viewer',access_level='read_only',permissions='{}'
where project_id=current_setting('drashx.access_fixture')::bigint
  and user_id in ('22222222-2222-4222-8222-222222222222','44444444-4444-4444-8444-444444444444');
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ declare
 pid bigint:=current_setting('drashx.access_fixture')::bigint;
 v bigint:=(select id from public.verses where osis_id='Gen.1.1');
 n bigint:=(select id from public.commentaries where project_id=pid and title='Permission note');
 f jsonb:='[{"sort_order":1,"body":"Owned footnote"}]';
begin
 perform public.studio_save_commentary(pid,v,n,'lemma','Permission note','Edited by original author','{"type":"doc"}',null,f);
 perform public.studio_save_commentary(pid,v,n,'lemma','Permission note','Edited by original author','{"type":"doc"}',null,
   '[{"sort_order":1,"body":"Updated owned footnote"}]');
 if not exists (select 1 from public.commentaries where id=n and body='Edited by original author') or not exists (
   select 1 from public.commentary_footnotes where commentary_id=n and body='Updated owned footnote'
 ) then raise exception 'Existing commentary edit or footnotes failed'; end if;
 begin
   perform public.studio_save_commentary(pid,v,null,'lemma','Not authorized','Not authorized','{"type":"doc"}',null,'[]');
   raise exception 'Viewer unexpectedly can post a new commentary';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
update public.project_commentary_discussions set body='Edited after role change' where body='Admin revised reply';
do $$ begin
 if not exists(select 1 from public.project_commentary_discussions where body='Edited after role change')
   then raise exception 'Existing reply edit failed after role change'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
delete from public.project_members
where project_id=current_setting('drashx.access_fixture')::bigint and user_id='22222222-2222-4222-8222-222222222222';
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if private.can_edit_verse_post(current_setting('drashx.access_fixture')::bigint,(select auth.uid()))
   or exists(select 1 from public.commentaries where title='Permission note')
   then raise exception 'Former collaborator retains commentary access'; end if;
end $$;
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',true);
delete from public.commentaries where title='Permission note';
do $$ begin
  if exists(select 1 from public.project_commentary_discussions where body='Edited after role change')
    then raise exception 'Admin thread removal failed'; end if;
end $$;
rollback;
