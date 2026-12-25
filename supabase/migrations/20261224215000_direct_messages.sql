-- #272 private messages, on the existing block (#69) and follow (#70) model.
-- Off until private.direct_message_controls.enabled is set, and every person
-- starts with messages Off. No email, search, feed or analytics reads these tables.
begin;
create table private.direct_message_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.direct_message_controls(singleton,enabled) values(true,false);
create table private.message_settings(
 user_id uuid primary key references auth.users(id) on delete cascade,
 audience text not null default 'off' check(audience in ('off','friends','followers','public')),
 updated_at timestamptz not null default now()
);
-- One conversation for each pair, whoever writes first.
create table private.conversations(
 id uuid primary key default gen_random_uuid(),
 user_a uuid not null references auth.users(id) on delete cascade,
 user_b uuid not null references auth.users(id) on delete cascade,
 requester_id uuid not null,
 state text not null default 'pending' check(state in ('pending','accepted','declined')),
 requested_at timestamptz not null default now(),
 last_at timestamptz not null default now(),
 check(user_a<user_b),check(requester_id in (user_a,user_b)),unique(user_a,user_b)
);
create index conversations_b_idx on private.conversations(user_b);
create table private.conversation_views(
 conversation_id uuid not null references private.conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 read_through bigint not null default 0,
 muted boolean not null default false,
 primary key(conversation_id,user_id)
);
create table private.direct_messages(
 id bigint generated always as identity primary key,
 conversation_id uuid not null references private.conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 2000),
 created_at timestamptz not null default now()
);
create index direct_messages_conversation_idx on private.direct_messages(conversation_id,id desc);
create index direct_messages_sender_idx on private.direct_messages(sender_id,created_at desc);
-- A request counts against the daily limit even if it is later declined.
create table private.message_request_log(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create index message_request_log_idx on private.message_request_log(user_id,created_at desc);
-- A report keeps only the one reported message, for the site owner to review.
create table private.message_reports(
 id bigint generated always as identity primary key,
 message_id bigint references private.direct_messages(id) on delete set null,
 reporter_id uuid not null references auth.users(id) on delete cascade,
 reported_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check(reason in ('spam','harassment','threat','other')),
 body text not null,
 created_at timestamptz not null default now(),
 unique(message_id,reporter_id)
);
do $$ declare t text; begin
 foreach t in array array['direct_message_controls','message_settings','conversations','conversation_views','direct_messages','message_request_log','message_reports'] loop
  execute format('alter table private.%I enable row level security',t);
  execute format('revoke all on private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function private.direct_messages_ready() returns boolean
language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and coalesce((select enabled from private.direct_message_controls where singleton),false)
 and private.block_creation_enabled() -- never offer messages without a working block
 and private.identity_card_actor_allowed() and coalesce(public.has_current_legal_acceptance(auth.uid()),false) $$;
create function private.message_audience(p_user uuid) returns text
language sql stable security definer set search_path=''
as $$ select coalesce((select audience from private.message_settings where user_id=p_user),'off') $$;
-- Same rule as lib/message-request-audience.ts. Blocks in either direction win.
create function private.may_request_message(p_from uuid,p_to uuid) returns boolean
language sql stable security definer set search_path=''
as $$ select p_from is not null and p_to is not null and p_from<>p_to
 and not exists(select 1 from private.user_blocks b where (b.blocker_id=p_from and b.blocked_id=p_to) or (b.blocker_id=p_to and b.blocked_id=p_from))
 and case private.message_audience(p_to)
  when 'public' then true
  when 'followers' then exists(select 1 from private.user_follows where follower_id=p_from and followed_id=p_to)
  when 'friends' then exists(select 1 from private.user_follows where follower_id=p_from and followed_id=p_to) and exists(select 1 from private.user_follows where follower_id=p_to and followed_id=p_from)
  else false end $$;
-- Accepting is consent for later messages. Off, or a block, still stops every one.
create function private.may_send_message(p_from uuid,p_conversation private.conversations) returns boolean
language sql stable security definer set search_path=''
as $$ select p_conversation.state='accepted' and p_from in (p_conversation.user_a,p_conversation.user_b)
 and private.message_audience(case when p_from=p_conversation.user_a then p_conversation.user_b else p_conversation.user_a end)<>'off'
 and not exists(select 1 from private.user_blocks b where (b.blocker_id=p_conversation.user_a and b.blocked_id=p_conversation.user_b) or (b.blocker_id=p_conversation.user_b and b.blocked_id=p_conversation.user_a)) $$;
create function private.message_target(p_handle text) returns uuid
language sql stable security definer set search_path=''
as $$ select coalesce(private.visible_profile_id(p_handle),private.identity_card_target(p_handle)) $$;
create function private.clean_message(p_body text) returns text
language plpgsql immutable set search_path='' as $$ declare v text:=btrim(regexp_replace(coalesce(p_body,''),E'[\\x01-\\x08\\x0b-\\x1f\\x7f]','','g'),E' \n\t');begin
 if char_length(v) not between 1 and 2000 then raise exception 'Invalid message' using errcode='22023';end if;return v;
end $$;
-- Serializes one sender, so two tabs cannot pass a limit together.
create function private.check_message_rate(p_user uuid) returns void
language plpgsql security definer set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,27227));
 if (select count(*) from private.direct_messages where sender_id=p_user and created_at>now()-interval '1 minute')>=20
  or (select count(*) from private.direct_messages where sender_id=p_user and created_at>now()-interval '1 day')>=500 then raise exception 'Message limit reached' using errcode='54000';end if;
end $$;
create function private.message_person(p_user uuid) returns jsonb
language sql stable security definer set search_path=''
as $$ select jsonb_build_object('handle',n.handle,'name',case when private.visible_profile_id(n.handle)=p_user then d.public_name end,
  'avatar',case when private.visible_profile_id(n.handle)=p_user and d.show_avatar_public then d.avatar_style end)
 from (select p_user) u left join private.usernames n on n.user_id=p_user left join public.public_profile_drafts d on d.user_id=p_user $$;

-- My setting and unread total. Null when messages are not available to me.
create function public.my_message_settings() returns jsonb
language sql stable security definer set search_path=''
as $$ select case when private.direct_messages_ready() then jsonb_build_object('audience',private.message_audience(auth.uid()),
 'unread',(select count(*) from private.conversations c left join private.conversation_views v on v.conversation_id=c.id and v.user_id=auth.uid()
  where auth.uid() in (c.user_a,c.user_b) and not coalesce(v.muted,false) and (c.state='accepted' or (c.state='pending' and c.requester_id<>auth.uid()))
  and exists(select 1 from private.direct_messages m where m.conversation_id=c.id and m.sender_id<>auth.uid() and m.id>coalesce(v.read_through,0)))) end $$;
create function public.set_message_audience(p_audience text) returns text
language plpgsql security definer set search_path='' as $$ begin
 if not private.direct_messages_ready() then raise exception 'Messages unavailable' using errcode='42501';end if;
 if p_audience is null or p_audience not in ('off','friends','followers','public') then raise exception 'Invalid setting' using errcode='22023';end if;
 insert into private.message_settings(user_id,audience) values(auth.uid(),p_audience) on conflict(user_id) do update set audience=excluded.audience,updated_at=now();
 return p_audience;
end $$;
-- What the Message button should do. Null means show nothing, with no reason given.
create function public.message_entry(p_handle text) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare me uuid:=auth.uid();target uuid;c private.conversations;begin
 if not private.direct_messages_ready() then return null;end if;
 target:=private.message_target(p_handle);
 if target is null or target=me then return null;end if;
 select * into c from private.conversations where user_a=least(me,target) and user_b=greatest(me,target);
 if found and (c.state='accepted' or c.requester_id=me or c.state='pending') then return jsonb_build_object('state','open','id',c.id);end if;
 if not private.may_request_message(me,target) then return null;end if;
 return jsonb_build_object('state',case when private.message_audience(me)='off' then 'turn_on' else 'request' end);
end $$;
create function public.start_message_request(p_handle text,p_body text) returns uuid
language plpgsql security definer set search_path='' as $$ declare me uuid:=auth.uid();target uuid;v text;c private.conversations;begin
 if not private.direct_messages_ready() then raise exception 'Messages unavailable' using errcode='42501';end if;
 v:=private.clean_message(p_body);target:=private.message_target(p_handle);
 if target is null or target=me then raise exception 'Messages unavailable' using errcode='42501';end if;
 perform private.check_message_rate(me);
 perform private.lock_relationship_pair(me,target);
 -- A sender with messages Off could never be answered.
 if private.message_audience(me)='off' or not private.may_request_message(me,target) then raise exception 'Messages unavailable' using errcode='42501';end if;
 select * into c from private.conversations where user_a=least(me,target) and user_b=greatest(me,target) for update;
 -- Only the person who declined may start again.
 if found and not (c.state='declined' and c.requester_id<>me) then raise exception 'Conversation exists' using errcode='23505';end if;
 if (select count(*) from private.message_request_log where user_id=me and created_at>now()-interval '1 day')>=10 then raise exception 'Request limit reached' using errcode='54000';end if;
 insert into private.message_request_log(user_id) values(me);
 if c.id is null then
  insert into private.conversations(user_a,user_b,requester_id) values(least(me,target),greatest(me,target),me) returning * into c;
 else
  update private.conversations set state='pending',requester_id=me,requested_at=now(),last_at=now() where id=c.id;
 end if;
 insert into private.direct_messages(conversation_id,sender_id,body) values(c.id,me,v);
 return c.id;
end $$;
create function public.answer_message_request(p_conversation uuid,p_accept boolean) returns boolean
language plpgsql security definer set search_path='' as $$ declare me uuid:=auth.uid();c private.conversations;begin
 if not private.direct_messages_ready() or p_accept is null then raise exception 'Messages unavailable' using errcode='42501';end if;
 select * into c from private.conversations where id=p_conversation and me in (user_a,user_b) for update;
 if not found or c.state<>'pending' or c.requester_id=me then raise exception 'Request unavailable' using errcode='42501';end if;
 if p_accept and private.interaction_blocked(c.requester_id) then raise exception 'Request unavailable' using errcode='42501';end if;
 update private.conversations set state=case when p_accept then 'accepted' else 'declined' end where id=c.id;
 return p_accept;
end $$;
create function public.send_direct_message(p_conversation uuid,p_body text) returns bigint
language plpgsql security definer set search_path='' as $$ declare me uuid:=auth.uid();c private.conversations;v text;r bigint;begin
 if not private.direct_messages_ready() then raise exception 'Messages unavailable' using errcode='42501';end if;
 v:=private.clean_message(p_body);
 perform private.check_message_rate(me);
 select * into c from private.conversations where id=p_conversation and me in (user_a,user_b);
 if not found then raise exception 'Messages unavailable' using errcode='42501';end if;
 perform private.lock_relationship_pair(c.user_a,c.user_b);
 select * into c from private.conversations where id=p_conversation for update;
 if not private.may_send_message(me,c) then raise exception 'Messages unavailable' using errcode='42501';end if;
 insert into private.direct_messages(conversation_id,sender_id,body) values(c.id,me,v) returning id into r;
 update private.conversations set last_at=now() where id=c.id;
 return r;
end $$;
-- A declined request still reads as "sent" to the person who sent it.
create function public.my_conversations(p_requests boolean default false) returns jsonb
language sql stable security definer set search_path=''
as $$ select case when private.direct_messages_ready() then coalesce((select jsonb_agg(x.item order by x.last_at desc,x.id) from (
 select c.id,c.last_at,private.message_person(o.id)||jsonb_build_object('id',c.id,'at',c.last_at,'muted',coalesce(v.muted,false),
  'sent',c.requester_id=auth.uid() and c.state<>'accepted','preview',left(m.body,140),'mine',m.sender_id=auth.uid(),
  'unread',m.sender_id<>auth.uid() and m.id>coalesce(v.read_through,0)) item
 from private.conversations c cross join lateral (select case when c.user_a=auth.uid() then c.user_b else c.user_a end id) o
 left join private.conversation_views v on v.conversation_id=c.id and v.user_id=auth.uid()
 join lateral (select id,body,sender_id from private.direct_messages where conversation_id=c.id order by id desc limit 1) m on true
 where auth.uid() in (c.user_a,c.user_b) and case when p_requests then c.state='pending' and c.requester_id<>auth.uid() else c.state='accepted' or c.requester_id=auth.uid() end
 order by c.last_at desc,c.id limit 100) x),'[]'::jsonb) end $$;
create function public.read_conversation(p_conversation uuid,p_before bigint default null) returns jsonb
language sql stable security definer set search_path=''
as $$ select case when private.direct_messages_ready() then (select private.message_person(case when c.user_a=auth.uid() then c.user_b else c.user_a end)
 ||jsonb_build_object('id',c.id,'muted',coalesce(v.muted,false),'state',case when c.state='accepted' then 'accepted' when c.requester_id=auth.uid() then 'sent' when c.state='pending' then 'request' else 'declined' end,
  'canSend',private.may_send_message(auth.uid(),c),
  'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'body',m.body,'mine',m.sender_id=auth.uid(),'at',m.created_at) order by m.id) from
   (select * from private.direct_messages where conversation_id=c.id and (p_before is null or id<p_before) order by id desc limit 51) m),'[]'::jsonb))
 from private.conversations c left join private.conversation_views v on v.conversation_id=c.id and v.user_id=auth.uid()
 where c.id=p_conversation and auth.uid() in (c.user_a,c.user_b)) end $$;
create function public.mark_conversation_read(p_conversation uuid,p_message bigint) returns boolean
language plpgsql security definer set search_path='' as $$ begin
 if not private.direct_messages_ready() or not exists(select 1 from private.conversations c join private.direct_messages m on m.conversation_id=c.id
  where c.id=p_conversation and m.id=p_message and auth.uid() in (c.user_a,c.user_b)) then return false;end if;
 insert into private.conversation_views(conversation_id,user_id,read_through) values(p_conversation,auth.uid(),p_message)
  on conflict(conversation_id,user_id) do update set read_through=greatest(private.conversation_views.read_through,excluded.read_through);
 return true;
end $$;
create function public.set_conversation_muted(p_conversation uuid,p_muted boolean) returns boolean
language plpgsql security definer set search_path='' as $$ begin
 if not private.direct_messages_ready() or p_muted is null or not exists(select 1 from private.conversations where id=p_conversation and auth.uid() in (user_a,user_b)) then raise exception 'Messages unavailable' using errcode='42501';end if;
 insert into private.conversation_views(conversation_id,user_id,muted) values(p_conversation,auth.uid(),p_muted) on conflict(conversation_id,user_id) do update set muted=excluded.muted;
 return p_muted;
end $$;
create function public.report_direct_message(p_message bigint,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$ declare m private.direct_messages;begin
 if not private.direct_messages_ready() then raise exception 'Messages unavailable' using errcode='42501';end if;
 if p_reason is null or p_reason not in ('spam','harassment','threat','other') then raise exception 'Invalid reason' using errcode='22023';end if;
 select d.* into m from private.direct_messages d join private.conversations c on c.id=d.conversation_id where d.id=p_message and auth.uid() in (c.user_a,c.user_b) and d.sender_id<>auth.uid();
 if not found then raise exception 'Message unavailable' using errcode='42501';end if;
 insert into private.message_reports(message_id,reporter_id,reported_id,reason,body) values(m.id,auth.uid(),m.sender_id,p_reason,m.body) on conflict do nothing;
 return true;
end $$;
-- Blocking must work from the conversation even after the other person hides their profile.
create function public.block_conversation(p_conversation uuid) returns boolean
language plpgsql security definer set search_path='' as $$ declare c private.conversations;begin
 select * into c from private.conversations where id=p_conversation and auth.uid() in (user_a,user_b);
 if not found or not private.direct_messages_ready() then raise exception 'Messages unavailable' using errcode='42501';end if;
 insert into private.user_blocks(blocker_id,blocked_id) values(auth.uid(),case when c.user_a=auth.uid() then c.user_b else c.user_a end) on conflict do nothing;
 return true;
end $$;
do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='private' and p.proname in
  ('direct_messages_ready','message_audience','may_request_message','may_send_message','message_target','clean_message','check_message_rate','message_person'))
  or (n.nspname='public' and p.proname in ('my_message_settings','set_message_audience','message_entry','start_message_request','answer_message_request','send_direct_message','my_conversations','read_conversation','mark_conversation_read','set_conversation_muted','report_direct_message','block_conversation')) loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
end $$;
grant execute on function public.my_message_settings(),public.set_message_audience(text),public.message_entry(text),public.start_message_request(text,text),
 public.answer_message_request(uuid,boolean),public.send_direct_message(uuid,text),public.my_conversations(boolean),public.read_conversation(uuid,bigint),
 public.mark_conversation_read(uuid,bigint),public.set_conversation_muted(uuid,boolean),public.report_direct_message(bigint,text),public.block_conversation(uuid) to authenticated;
commit;
