-- #271: one private like per reader on an approved public work. Off until switched on. No voter list, ranking,
-- notification or feed is stored or derived. Totals stay hidden until the author shows them.
begin;
create table private.work_like_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.work_like_controls default values;
create table private.work_likes(
 work_id uuid not null references private.work_publications(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 -- False when a block stood between reader and author at any time since the like. The reader still sees their heart:
 -- hiding it would tell them who wrote a work published without a name.
 counted boolean not null default true,
 created_at timestamptz not null default now(),
 primary key(work_id,user_id)
);
create index work_likes_user_idx on private.work_likes(user_id);
create table private.work_like_days(user_id uuid primary key references auth.users(id) on delete cascade,day date not null,used integer not null);
create table private.work_like_preferences(user_id uuid primary key references auth.users(id) on delete cascade,show_on_works boolean not null default false,show_on_profile boolean not null default false);
create index if not exists work_publications_author_idx on private.work_publications(author_id);
alter table private.work_like_controls enable row level security;
alter table private.work_likes enable row level security;
alter table private.work_like_days enable row level security;
alter table private.work_like_preferences enable row level security;
revoke all on private.work_like_controls,private.work_likes,private.work_like_days,private.work_like_preferences from public,anon,authenticated,service_role;
create function private.work_likes_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.work_publication_enabled() and coalesce((select enabled from private.work_like_controls where singleton),false)
$$;
-- The same answer, held until the caller commits: turning off any of the three switches waits for the caller or is waited
-- for, so nothing is written after one is off. Volatile, so the second statement sees what the first waited for.
create function private.hold_work_likes_enabled() returns boolean language plpgsql security definer set search_path='' as $$ begin
 perform 1 from private.project_publication_controls where singleton for share;
 perform 1 from private.work_publication_controls where singleton for share;
 perform 1 from private.work_like_controls where singleton for share;
 return private.work_likes_enabled();
end $$;
create function private.work_like_blocked(p_reader uuid,p_author uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.user_blocks b where (b.blocker_id=p_reader and b.blocked_id=p_author) or (b.blocker_id=p_author and b.blocked_id=p_reader))
$$;
revoke all on function private.work_likes_enabled(),private.hold_work_likes_enabled(),private.work_like_blocked(uuid,uuid) from public,anon,authenticated,service_role;

-- Likes belong to one approved text in one visible project. Any change starts again from none.
create function private.clear_work_likes() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if tg_table_name='work_publications' then
  if new.status<>'published' or (new.title,new.body,new.source_hash,new.author_id) is distinct from (old.title,old.body,old.source_hash,old.author_id) then
   delete from private.work_likes where work_id=new.id;
  end if;
 elsif tg_op='DELETE' or not new.published or new.consented_by is distinct from old.consented_by then
  delete from private.work_likes l using private.work_publications w where w.id=l.work_id and w.project_id=old.project_id;
 end if;
 return null;
end $$;
create function private.discount_blocked_likes() returns trigger language plpgsql security definer set search_path='' as $$ begin
 update private.work_likes l set counted=false from private.work_publications w where w.id=l.work_id and l.counted
  and ((l.user_id=new.blocker_id and w.author_id=new.blocked_id) or (l.user_id=new.blocked_id and w.author_id=new.blocker_id));
 return null;
end $$;
revoke all on function private.clear_work_likes(),private.discount_blocked_likes() from public,anon,authenticated,service_role;
create trigger clear_work_likes after update on private.work_publications for each row execute function private.clear_work_likes();
create trigger clear_work_likes after update or delete on private.project_publications for each row execute function private.clear_work_likes();
create trigger discount_blocked_likes after insert on private.user_blocks for each row execute function private.discount_blocked_likes();

-- What one reader may see. The author always sees their own total; everyone else only if the author shows it, and never
-- on a work published without a name: a blocked reader's total could otherwise tell them who wrote it.
create function public.work_like_state(p_public_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid();author uuid;named boolean;own private.work_likes%rowtype;active boolean:=private.work_likes_enabled();shown boolean;total bigint;
begin
 select s.author_id,w.byline is not null into author,named from private.visible_public_works w join private.work_publications s on s.id=w.id where w.id=p_public_id;
 if author is null then return null;end if;
 select * into own from private.work_likes where work_id=p_public_id and user_id=caller;
 if not active and own.user_id is null then return null;end if;
 shown:=active and (author=caller or named and coalesce((select show_on_works from private.work_like_preferences where user_id=author),false));
 if shown then select count(*) into total from private.work_likes where work_id=p_public_id and (counted or user_id=caller);end if;
 return jsonb_build_object('liked',own.user_id is not null,'mine',caller is not null and author=caller,
  'can_like',active and caller is not null and author<>caller and private.publication_actor_eligible(caller) and public.has_current_legal_acceptance(caller),'count',total);
end $$;

-- Removing is always allowed and never gives back one of the day's 30.
create function public.set_work_like(p_public_id uuid,p_liked boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();author uuid;project bigint;today date:=(now() at time zone 'utc')::date;spent integer;state jsonb;
begin
 if caller is null or p_public_id is null or p_liked is null then return null;end if;
 if not p_liked then
  delete from private.work_likes where work_id=p_public_id and user_id=caller;
  return coalesce(public.work_like_state(p_public_id),jsonb_build_object('liked',false,'mine',false,'can_like',false,'count',null));
 end if;
 -- Nothing is stored for a request that cannot become a like: switched off, no such work, or a reader who may not like it.
 state:=public.work_like_state(p_public_id);
 if state is null or (state->>'liked')::boolean then return state;end if;
 if not (state->>'can_like')::boolean then return null;end if;
 -- Switching off, unpublishing, hiding and blocking wait for this or are waited for, so none can leave a like or a day row behind.
 if not private.hold_work_likes_enabled() then return null;end if;
 select project_id into project from private.work_publications where id=p_public_id;
 perform 1 from private.project_publications where project_id=project for share;
 select author_id into author from private.work_publications where id=p_public_id for share;
 perform private.lock_relationship_pair(caller,author);
 state:=public.work_like_state(p_public_id);
 if state is null or (state->>'liked')::boolean then return state;end if;
 if not (state->>'can_like')::boolean then return null;end if;
 -- Certain now, so the day is counted. This row also makes one reader's likes take turns at the limit.
 insert into private.work_like_days(user_id,day,used) values(caller,today,0)
  on conflict(user_id) do update set day=today,used=case when private.work_like_days.day=today then private.work_like_days.used else 0 end returning used into spent;
 if spent>=30 then return state||jsonb_build_object('limited',true);end if;
 insert into private.work_likes(work_id,user_id,counted) values(p_public_id,caller,not private.work_like_blocked(caller,author));
 update private.work_like_days set used=used+1 where user_id=caller;
 return public.work_like_state(p_public_id);
end $$;

create function public.my_work_like_preferences() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid();pref private.work_like_preferences%rowtype;
begin
 if caller is null then return null;end if;
 select * into pref from private.work_like_preferences where user_id=caller;
 if not private.work_likes_enabled() and not coalesce(pref.show_on_works or pref.show_on_profile,false) then return null;end if;
 return jsonb_build_object('works',coalesce(pref.show_on_works,false),'profile',coalesce(pref.show_on_profile,false));
end $$;
create function public.set_my_work_like_preferences(p_works boolean,p_profile boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();
begin
 if caller is null or p_works is null or p_profile is null then return null;end if;
 if (p_works or p_profile) and not (private.work_likes_enabled() and private.publication_actor_eligible(caller) and public.has_current_legal_acceptance(caller)) then return null;end if;
 if not (p_works or p_profile) then
  update private.work_like_preferences set show_on_works=false,show_on_profile=false where user_id=caller;
  return jsonb_build_object('works',false,'profile',false);
 end if;
 if not private.hold_work_likes_enabled() then return null;end if;
 insert into private.work_like_preferences(user_id,show_on_works,show_on_profile) values(caller,p_works,p_profile)
  on conflict(user_id) do update set show_on_works=excluded.show_on_works,show_on_profile=excluded.show_on_profile;
 return jsonb_build_object('works',p_works,'profile',p_profile);
end $$;

-- Works published without a name are left out, so the total never hints at them.
create function public.profile_like_total(p_handle text) returns bigint language plpgsql stable security definer set search_path='' as $$
declare target uuid:=private.visible_profile_id(p_handle);
begin
 if target is null or not private.work_likes_enabled() or not coalesce((select show_on_profile from private.work_like_preferences where user_id=target),false) then return null;end if;
 return (select count(*) from private.work_likes l join private.work_publications s on s.id=l.work_id join private.visible_public_works w on w.id=s.id where s.author_id=target and w.byline is not null and l.counted);
end $$;
revoke all on function public.work_like_state(uuid),public.set_work_like(uuid,boolean),public.my_work_like_preferences(),public.set_my_work_like_preferences(boolean,boolean),public.profile_like_total(text) from public,anon,authenticated,service_role;
grant execute on function public.work_like_state(uuid),public.profile_like_total(text) to anon,authenticated;
grant execute on function public.set_work_like(uuid,boolean),public.my_work_like_preferences(),public.set_my_work_like_preferences(boolean,boolean) to authenticated;
commit;
