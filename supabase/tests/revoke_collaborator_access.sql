-- Runs after rls_smoke supplies dedicated synthetic users and a Genesis fixture.
begin;
insert into public.projects (slug, title, owner_id)
values ('revocation-fixture', 'Revocation fixture', '11111111-1111-4111-8111-111111111111'),
       ('revocation-unrelated', 'Unrelated fixture', '11111111-1111-4111-8111-111111111111');
select set_config('drashx.revocation_project', id::text, true) from public.projects where slug='revocation-fixture';
select set_config('drashx.revocation_other', id::text, true) from public.projects where slug='revocation-unrelated';
select set_config('drashx.revocation_verse', id::text, true) from public.verses where osis_id='Gen.1.1';
insert into public.project_members (project_id, user_id, role)
select id, '22222222-2222-4222-8222-222222222222'::uuid, 'editor' from public.projects
where slug in ('revocation-fixture','revocation-unrelated');
insert into public.commentaries (project_id, verse_id, author_id, sort_order, body)
values (current_setting('drashx.revocation_project')::bigint,current_setting('drashx.revocation_verse')::bigint,
        '11111111-1111-4111-8111-111111111111',0,'Synthetic note');

set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare p bigint := current_setting('drashx.revocation_project')::bigint;
begin
  if not exists (select from public.commentaries where project_id=p) then raise exception 'Editor fixture did not begin with access'; end if;
  delete from public.project_members where project_id=p and user_id=auth.uid();
  if found then raise exception 'Non-owner removed a member'; end if;
end $$;

select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint := current_setting('drashx.revocation_project')::bigint; removed uuid;
begin
  delete from public.project_members where project_id=p and role<>'owner'
    and user_id='22222222-2222-4222-8222-222222222222' returning user_id into removed;
  if removed is distinct from '22222222-2222-4222-8222-222222222222'::uuid then
    raise exception 'Expected the deleted member row, as used by the project settings action';
  end if;
  begin
    delete from public.project_members where project_id=p and role='owner';
    raise exception 'Last owner was not protected';
  exception when raise_exception then
    if sqlerrm <> 'project must keep an owner' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare p bigint := current_setting('drashx.revocation_project')::bigint;
declare other_project bigint := current_setting('drashx.revocation_other')::bigint;
begin
  if exists (select from public.projects where id=p)
    or exists (select from public.commentaries where project_id=p) then
    raise exception 'A removed member retained read access';
  end if;
  if not exists (select from public.projects where id=other_project) then
    raise exception 'Another project membership was removed';
  end if;
  begin
    insert into public.commentaries (project_id,verse_id,author_id,sort_order,body)
    values (p,current_setting('drashx.revocation_verse')::bigint,auth.uid(),5,'Denied');
    raise exception 'A removed member retained write access';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
-- A formerly shared project is still not directly deletable by its owner.
do $$ begin
  begin
    delete from public.projects where id=current_setting('drashx.revocation_project')::bigint;
    raise exception 'Formerly shared project was directly deletable';
  exception when insufficient_privilege then null;
  end;
  if not exists (select from public.projects where id=current_setting('drashx.revocation_project')::bigint) then
    raise exception 'Formerly shared project disappeared';
  end if;
end $$;
reset role;
-- Privileged disposable cleanup remains possible, never a client action.
delete from public.projects where id=current_setting('drashx.revocation_project')::bigint;
do $$
begin
  if exists (select from public.projects where id=current_setting('drashx.revocation_project')::bigint) then
    raise exception 'Privileged fixture cleanup could not cascade';
  end if;
  if not exists (select from public.projects where id=current_setting('drashx.revocation_other')::bigint) then
    raise exception 'Unrelated project was affected';
  end if;
end $$;
rollback;
