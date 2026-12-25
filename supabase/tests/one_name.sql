-- #221: a profile save sets both names together or neither, only when asked, and only for its owner.
begin;
insert into auth.users(id,raw_user_meta_data) values('22100000-0000-4000-8000-0000000000a1','{"collaboration_name":"Team name"}'),('22100000-0000-4000-8000-0000000000a2','{"collaboration_name":"Someone else"}');
insert into public.public_profile_drafts(user_id,handle,public_name) values('22100000-0000-4000-8000-0000000000a1',private.ensure_username('22100000-0000-4000-8000-0000000000a1'),'Old public name');
create function pg_temp.names() returns text language sql as $$ select d.public_name||'|'||p.collaboration_name||'|'||coalesce(d.name_revision::text,'-') from public.public_profile_drafts d join public.profiles p on p.id=d.user_id where d.user_id='22100000-0000-4000-8000-0000000000a1' $$;
select set_config('request.jwt.claim.sub','22100000-0000-4000-8000-0000000000a1',true);
set local role authenticated;
do $$ declare rev bigint;begin
 -- An ordinary save, such as from the earlier version of the site, leaves the collaborator name alone.
 update public.public_profile_drafts set bio='Hello',public_name='New public name' where user_id=auth.uid();
 if pg_temp.names()<>'New public name|Team name|-' then raise exception 'Names mixed: %',pg_temp.names();end if;
 select collaboration_revision into rev from public.profiles where id=auth.uid();
 update public.public_profile_drafts set public_name='One name',name_revision=rev where user_id=auth.uid();
 if pg_temp.names()<>'One name|One name|-' then raise exception 'Names not saved together: %',pg_temp.names();end if;
 -- An older tab changes neither.
 begin
  update public.public_profile_drafts set public_name='Late name',name_revision=rev where user_id=auth.uid();
  raise exception 'Stale name accepted' using errcode='P0002';
 exception when sqlstate 'DX001' then null;end;
 -- Refused by the name rules: neither again.
 begin
  update public.public_profile_drafts set public_name='Two  spaces',name_revision=rev+1 where user_id=auth.uid();
  raise exception 'Bad name accepted' using errcode='P0002';
 exception when check_violation then null;end;
 if pg_temp.names()<>'One name|One name|-' then raise exception 'A refused save left a trace: %',pg_temp.names();end if;
 begin
  insert into public.public_profile_drafts(user_id,public_name,name_revision) values('22100000-0000-4000-8000-0000000000a2','Taken over',0);
  raise exception 'Wrote for someone else' using errcode='P0002';
 exception when sqlstate 'DX001' or insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin if (select collaboration_name from public.profiles where id='22100000-0000-4000-8000-0000000000a2')<>'Someone else' then raise exception 'Another account changed';end if;end $$;
rollback;
