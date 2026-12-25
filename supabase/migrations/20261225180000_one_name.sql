-- #221: one Name. A profile save may also set the name project collaborators see, in the same write.
-- Nothing is copied or changed for existing accounts: a name that differs stays until its owner asks for one.
begin;
-- Never stored. The editor sends the revision of the collaborator name it was opened with, and the trigger empties it.
alter table public.public_profile_drafts add column name_revision bigint check(name_revision is null);
create function private.save_one_name() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.name_revision is null then return new;end if;
 update public.profiles set collaboration_name=new.public_name where id=new.user_id and collaboration_revision=new.name_revision;
 if not found then raise exception 'The name was changed elsewhere' using errcode='DX001';end if;
 new.name_revision:=null;
 return new;
end $$;
revoke all on function private.save_one_name() from public,anon,authenticated,service_role;
grant execute on function private.save_one_name() to authenticated;
create trigger save_one_name before insert or update of name_revision on public.public_profile_drafts
 for each row execute function private.save_one_name();
commit;
