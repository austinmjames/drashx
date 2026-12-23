-- #221: an explicitly chosen collaboration identity, never inferred from
-- private account names or email addresses. Existing public profiles stay intact.
begin;
alter table public.profiles add column collaboration_revision bigint not null default 0,
 add column collaboration_name text
  check (collaboration_name is null or (char_length(collaboration_name) between 1 and 80
    and collaboration_name=btrim(regexp_replace(collaboration_name,'[[:space:]]+',' ','g'))
    and collaboration_name !~ '[[:cntrl:]]'));
-- A separate revision prevents unrelated reader preference/account updates
-- invalidating a name editor. Direct row writers cannot reset the revision.
create function private.guard_collaboration_revision() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then new.collaboration_revision:=0;
 elsif new.collaboration_name is distinct from old.collaboration_name then
  new.collaboration_revision:=old.collaboration_revision+1;
 else new.collaboration_revision:=old.collaboration_revision;end if;
 return new;
end $$;
revoke all on function private.guard_collaboration_revision() from public,anon,authenticated,service_role;
grant execute on function private.guard_collaboration_revision() to authenticated;
create trigger guard_collaboration_revision before insert or update on public.profiles
 for each row execute function private.guard_collaboration_revision();
-- The new registration page and action both require the exact schema.
create function public.collaboration_identity_available() returns boolean
language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.collaboration_identity_available() from public,anon,authenticated,service_role;
grant execute on function public.collaboration_identity_available() to anon,authenticated;
create or replace function private.insert_profile_for_user()
returns trigger language plpgsql security definer set search_path='' as $$
declare chosen text; picked text;
begin
 chosen:=nullif(btrim(regexp_replace(coalesce(new.raw_user_meta_data->>'collaboration_name',''),'[[:space:]]+',' ','g')),'');
 if char_length(chosen)>80 or chosen ~ '[[:cntrl:]]' then chosen:=null;end if;
 insert into public.profiles(id,full_name,religion,details_prompted_at,collaboration_name)
 select new.id,parsed.full_name,parsed.religion,parsed.details_prompted_at,chosen
 from private.profile_from_metadata(new.raw_user_meta_data) parsed on conflict(id) do nothing;
 picked:=new.raw_user_meta_data->>'collaboration_avatar';
 if chosen is not null and picked in ('user','book','scroll','leaf','star','flame','sparkles','feather','shield') then
   insert into public.public_profile_drafts(user_id,handle,avatar_style,show_avatar_project)
   values(new.id,private.ensure_username(new.id),
    jsonb_build_object('background','blue','foreground','navy','icon',picked,'letter',null),true)
   on conflict(user_id) do nothing;
 end if;
 return new;
end $$;
-- No private account name or old initials are returned to coworkers.
create or replace function private.studio_member_icons(p_project bigint)
returns table(user_id uuid,initials text) language sql stable security definer set search_path='' as $$
 select m.user_id,upper(left(split_part(coalesce(p.collaboration_name,''),' ',1),1)||
 coalesce(left((regexp_match(coalesce(p.collaboration_name,''),' +([^ ]+)$'))[1],1),''))
 from public.project_members m left join public.profiles p on p.id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
 and not private.interaction_blocked(m.user_id)
$$;
create function public.studio_member_names(p_project bigint)
returns table(user_id uuid,display_name text) language sql stable security definer set search_path='' as $$
 select m.user_id,p.collaboration_name from public.project_members m join public.profiles p on p.id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
 and p.collaboration_name is not null and not private.interaction_blocked(m.user_id)
$$;
revoke all on function public.studio_member_names(bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_member_names(bigint) to authenticated;
-- A roster link is permitted only for an active member with an actually
-- published consented profile. Do not return any other draft fields.
create function private.studio_member_public_handles(p_project bigint)
returns table(user_id uuid,handle text) language sql stable security definer set search_path='' as $$
 select m.user_id,d.handle from public.project_members m
 join public.public_profile_drafts d on d.user_id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
 and not private.interaction_blocked(m.user_id)
 and d.published and d.publication_consent_at is not null
 and d.handle is not null
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version)
$$;
revoke all on function private.studio_member_public_handles(bigint) from public,anon,authenticated,service_role;
grant execute on function private.studio_member_public_handles(bigint) to authenticated;
create function public.studio_member_public_handles(p_project bigint)
returns table(user_id uuid,handle text) language sql stable security invoker set search_path='' as $$
 select * from private.studio_member_public_handles(p_project)
$$;
revoke all on function public.studio_member_public_handles(bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_member_public_handles(bigint) to authenticated;
commit;
