-- #272: every person and message here is made up, and everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('27227200-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end $$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'message-'||n||'@example.invalid',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,4) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
insert into public.projects(slug,title,owner_id) values('qa-messages','Synthetic messages',pg_temp.u(1));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.u(n),'viewer' from public.projects,generate_series(2,4) n where slug='qa-messages';
update private.identity_card_controls set enabled=true;update private.user_block_controls set enabled=true;update private.user_follow_controls set enabled=true;
create temporary table h as select n,(select handle from private.usernames where user_id=pg_temp.u(n)) handle from generate_series(1,4) n;
create temporary table k(name text primary key,id uuid,message bigint);
grant select on h to authenticated;grant select,insert,update on k to authenticated;
set local role authenticated;
select pg_temp.act(1);
do $$ begin -- Everything is absent until the owner turns it on.
 if public.my_message_settings() is not null or public.my_conversations() is not null or public.message_entry((select handle from h where n=2)) is not null then raise exception 'must start off';end if;
 perform pg_temp.fails('select public.set_message_audience(''public'')','42501');
end $$;
reset role;update private.direct_message_controls set enabled=true;set local role authenticated;
do $$ begin
 if public.my_message_settings()<>'{"audience":"off","unread":0}'::jsonb then raise exception 'default %',public.my_message_settings();end if;
 perform pg_temp.fails('select public.set_message_audience(''everyone'')','22023');perform pg_temp.fails('select count(*) from private.direct_messages','42501');
end $$;
select public.set_message_audience('public');
do $$ declare b text:=(select handle from h where n=2);begin -- Recipient is Off by default.
 if public.message_entry(b) is not null then raise exception 'off recipient visible';end if;
 perform pg_temp.fails(format('select public.start_message_request(%L,''Hello'')',b),'42501');
end $$;
select pg_temp.act(2);select public.set_message_audience('friends');select public.set_identity_card_follow((select handle from h where n=1),true);
select pg_temp.act(1);
select pg_temp.fails(format('select public.start_message_request(%L,''Hello'')',(select handle from h where n=2)),'42501');
select public.set_identity_card_follow((select handle from h where n=2),true);
do $$ declare b text:=(select handle from h where n=2);id uuid;begin
 if public.message_entry(b)<>'{"state":"request"}'::jsonb then raise exception 'friend entry';end if;
 perform pg_temp.fails(format('select public.start_message_request(%L,%L)',b,'  '),'22023');perform pg_temp.fails(format('select public.start_message_request(%L,repeat(''x'',2001))',b),'22023');
 id:=public.start_message_request(b,'  First hello  ');insert into k values('ab',id,null);
 perform pg_temp.fails(format('select public.start_message_request(%L,''Again'')',b),'23505');
 perform pg_temp.fails(format('select public.send_direct_message(%L,''Before accepting'')',id),'42501');
 perform pg_temp.fails(format('select public.answer_message_request(%L,true)',id),'42501');
 if public.read_conversation(id)->>'state'<>'sent' or public.message_entry(b)->>'state'<>'open' then raise exception 'sent state';end if;
end $$;
select pg_temp.act(3); -- Someone else sees nothing.
do $$ declare id uuid:=(select k.id from k where name='ab');begin
 if public.read_conversation(id) is not null or public.my_conversations()<>'[]'::jsonb or public.my_conversations(true)<>'[]'::jsonb then raise exception 'outsider read';end if;
 perform pg_temp.fails(format('select public.send_direct_message(%L,''Hi'')',id),'42501');perform pg_temp.fails(format('select public.answer_message_request(%L,true)',id),'42501');perform pg_temp.fails(format('select public.set_conversation_muted(%L,true)',id),'42501');perform pg_temp.fails(format('select public.block_conversation(%L)',id),'42501');
end $$;
select pg_temp.act(2);
do $$ declare id uuid:=(select k.id from k where name='ab');r jsonb;m bigint;begin
 r:=public.my_conversations(true);if jsonb_array_length(r)<>1 or r->0->>'preview'<>'First hello' or not (r->0->>'unread')::boolean or public.my_conversations()<>'[]'::jsonb then raise exception 'request list %',r;end if;
 if (public.my_message_settings()->>'unread')::int<>1 then raise exception 'unread';end if;
 perform pg_temp.fails(format('select public.send_direct_message(%L,''Reply before accepting'')',id),'42501');
 perform public.answer_message_request(id,true);m:=public.send_direct_message(id,'Reply');
 r:=public.read_conversation(id);if jsonb_array_length(r->'messages')<>2 or not (r->>'canSend')::boolean or r::text like '%27227200%' or r::text like '%example.invalid%' then raise exception 'conversation %',r;end if;
 if not public.mark_conversation_read(id,m) then raise exception 'mark';end if;
 if (public.my_message_settings()->>'unread')::int<>0 then raise exception 'mark read';end if;
 perform pg_temp.fails(format('select public.report_direct_message(%s,''spam'')',m),'42501');
 perform public.report_direct_message((r->'messages'->0->>'id')::bigint,'spam');perform public.report_direct_message((r->'messages'->0->>'id')::bigint,'spam');
 perform public.set_conversation_muted(id,true);
end $$;
select pg_temp.act(1);
do $$ declare id uuid:=(select k.id from k where name='ab');begin
 if (public.my_message_settings()->>'unread')::int<>1 then raise exception 'sender unread';end if;
 perform public.send_direct_message(id,'Third');
end $$;
select pg_temp.act(2);
do $$ declare id uuid:=(select k.id from k where name='ab');begin -- Muted does not count. Off stops new messages at once.
 if (public.my_message_settings()->>'unread')::int<>0 then raise exception 'muted unread';end if;
 perform public.set_message_audience('off');perform pg_temp.act(1);
 perform pg_temp.fails(format('select public.send_direct_message(%L,''After off'')',id),'42501');
 if (public.read_conversation(id)->>'canSend')::boolean then raise exception 'off can send';end if;
 perform pg_temp.act(2);perform public.set_message_audience('public');
 -- A block in either direction stops both people, with the same error as any other reason.
 perform public.block_conversation(id);
 perform pg_temp.fails(format('select public.send_direct_message(%L,''I blocked'')',id),'42501');perform pg_temp.act(1);
 perform pg_temp.fails(format('select public.send_direct_message(%L,''I am blocked'')',id),'42501');
end $$;
-- Declining is not revealed. Only the person who declined can start again.
select pg_temp.act(3);select public.set_message_audience('public');
do $$ declare id uuid;begin id:=public.start_message_request((select handle from h where n=2),'From three');insert into k values('cb',id,null);end $$;
select pg_temp.act(2);select public.answer_message_request((select id from k where name='cb'),false);
do $$ begin if public.my_conversations(true)<>'[]'::jsonb or jsonb_array_length(public.my_conversations())<>1 then raise exception 'declined still listed';end if;end $$;
select pg_temp.act(3);
do $$ begin
 if public.read_conversation((select id from k where name='cb'))->>'state'<>'sent' or public.my_conversations()->0->>'sent'<>'true' then raise exception 'decline revealed';end if;
 perform pg_temp.fails(format('select public.start_message_request(%L,''Again'')',(select handle from h where n=2)),'23505');
end $$;
select pg_temp.act(2);
do $$ begin if public.start_message_request((select handle from h where n=3),'Changed my mind')<>(select id from k where name='cb') then raise exception 'restart';end if;end $$;
-- Limits: ten requests a day, twenty messages a minute.
reset role;insert into private.message_request_log(user_id) select pg_temp.u(4) from generate_series(1,10);
insert into private.direct_messages(conversation_id,sender_id,body) select id,pg_temp.u(3),'Fill' from k,generate_series(1,20) where name='cb';
update private.conversations set state='accepted' where id=(select id from k where name='cb');
do $$ begin if (select count(*) from private.message_reports)<>1 or (select body from private.message_reports)<>'First hello' then raise exception 'report';end if;end $$;
set local role authenticated;select pg_temp.act(4);select public.set_message_audience('public');
select pg_temp.fails(format('select public.start_message_request(%L,''Eleventh'')',(select handle from h where n=3)),'54000');
select pg_temp.act(3);select pg_temp.fails(format('select public.send_direct_message(%L,''Too fast'')',(select id from k where name='cb')),'54000');
reset role;set local role anon;select set_config('request.jwt.claim.sub','',true);
select pg_temp.fails('select public.my_conversations()','42501');
reset role;rollback;
