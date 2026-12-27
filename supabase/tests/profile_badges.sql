-- Profile badges (#647). Made-up accounts only; everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz,add column if not exists created_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}';
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('64700000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end $$;
create function pg_temp.is(got text,wanted text,why text) returns void language plpgsql as $$ begin if got is distinct from wanted then raise exception '%: got %, wanted %',why,got,wanted;end if;end $$;
-- 1: ordinary early account. 2: registered a second too late. 3: site admin. 4: early, private profile.
insert into auth.users(id,email,email_confirmed_at,created_at) select pg_temp.u(n),'badge-'||n||'@example.invalid',now(),case when n=2 then timestamptz '2027-05-01 12:00:00+00' else timestamptz '2027-05-01 11:59:59+00' end from generate_series(1,4) n;
insert into private.site_admins(user_id) values(pg_temp.u(3));
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,4) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
do $$ declare v text;begin
 select version into v from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1;
 for i in 1..4 loop perform pg_temp.act(i);
  insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version) values(pg_temp.u(i),'Synthetic '||i,'badge-person-'||i,i<>4,case when i<>4 then now() end,case when i<>4 then v end);
 end loop;end $$;
set local role authenticated;
do $$ begin
 perform pg_temp.act(1);
 perform pg_temp.is(public.my_profile_badges()::text,'[{"badge": "founder", "shown": false}]','off by default');
 perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{}','nothing shown by default');
 perform pg_temp.fails('select public.save_my_profile_badges(array[''staff''])','42501');
 perform pg_temp.fails('select public.save_my_profile_badges(array[''founder'',''vip''])','42501');
 perform pg_temp.fails('select public.save_my_profile_badges(array[''pro''])','42501');
 perform pg_temp.fails('select public.save_my_profile_badges(array[''made-up''])','42501');
 perform pg_temp.fails('select public.save_my_profile_badges(null)','22023');
 perform pg_temp.fails('select public.save_my_profile_badges(array[null]::text[])','22023');
 perform public.save_my_profile_badges(array['founder','founder']);
 perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{founder}','founder shown');
 perform pg_temp.act(2);
 perform pg_temp.is(public.my_profile_badges()::text,'[]','too late for founder');
 perform pg_temp.act(4);perform public.save_my_profile_badges(array['founder']);
 perform pg_temp.is(public.read_profile_badges('badge-person-4')::text,'{}','a private profile shows nothing');
 -- Only site administrators see or change VIP.
 perform pg_temp.act(1);
 perform pg_temp.fails('select public.admin_vip_accounts()','42501');
 perform pg_temp.fails('select public.admin_set_vip(''badge-person-1'',true)','42501');
 perform pg_temp.fails('insert into private.vip_accounts(user_id) values('''||pg_temp.u(1)||''')','42501');
 perform pg_temp.fails('select * from private.profile_badge_choices','42501');
 perform pg_temp.fails('select private.qualified_badges('''||pg_temp.u(3)||''')','42501');
 perform pg_temp.act(3);
 perform pg_temp.is(public.read_profile_badges('badge-person-3')::text,'{}','staff never shown without choosing it');
 if public.admin_set_vip('nobody-here',true) then raise exception 'unknown username accepted';end if;
 perform pg_temp.fails('select public.admin_set_vip(''badge-person-1'',null)','22023');
 if not public.admin_set_vip('badge-person-1',true) or not public.admin_set_vip('badge-person-1',true) then raise exception 'give vip';end if;
 perform pg_temp.is(public.admin_vip_accounts()->0->>'handle','badge-person-1','vip list');
 if public.admin_vip_accounts()::text like '%64700000%' or public.admin_vip_accounts()::text like '%example.invalid%' then raise exception 'private detail';end if;
 perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{founder}','a given badge stays off until chosen');
 perform pg_temp.act(1);perform public.save_my_profile_badges(array['vip','founder']);
 perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{founder,vip}','both, in order');
 -- Removed, then another save, then given again: the earlier choice returns.
 perform pg_temp.act(3);perform public.admin_set_vip('badge-person-1',false);
 perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{founder}','removed vip disappears');
 perform pg_temp.act(1);perform pg_temp.fails('select public.save_my_profile_badges(array[''vip''])','42501');
 perform public.save_my_profile_badges('{}');perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{}','turned off');
 perform pg_temp.act(3);perform public.admin_set_vip('badge-person-1',true);
 perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{vip}','earlier choice returns');
 perform public.save_my_profile_badges(array['staff']);
 perform pg_temp.is(public.read_profile_badges('badge-person-3')::text,'{staff}','staff by choice');
end $$;
-- Pro follows the account's plan, and Staff follows the admin list.
reset role;
update auth.users set raw_app_meta_data=jsonb_build_object('drashx_author_pro_until',to_char(now() at time zone 'utc'+interval '1 day','YYYY-MM-DD"T"HH24:MI:SS"Z"')) where id=pg_temp.u(2);
delete from private.site_admins where user_id=pg_temp.u(3);
set local role authenticated;
do $$ begin perform pg_temp.act(2);perform public.save_my_profile_badges(array['pro']);
 perform pg_temp.is(public.read_profile_badges('badge-person-2')::text,'{pro}','pro shown');
 perform pg_temp.is(public.read_profile_badges('badge-person-3')::text,'{}','a former admin loses staff');end $$;
reset role;update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2026-01-01T00:00:00Z"}' where id=pg_temp.u(2);
update auth.users set banned_until=now()+interval '1 day' where id=pg_temp.u(1);
set local role authenticated;
do $$ begin perform pg_temp.is(public.read_profile_badges('badge-person-2')::text,'{}','lapsed pro disappears');
 perform pg_temp.act(1);perform pg_temp.fails('select public.save_my_profile_badges(''{}'')','42501');end $$;
reset role;set local role anon;select set_config('request.jwt.claim.sub','',true);
do $$ begin perform pg_temp.is(public.read_profile_badges('badge-person-1')::text,'{vip}','guests see chosen badges');
 perform pg_temp.fails('select public.my_profile_badges()','42501');perform pg_temp.fails('select public.save_my_profile_badges(''{}'')','42501');
 perform pg_temp.fails('select public.admin_vip_accounts()','42501');perform pg_temp.fails('select public.admin_set_vip(''badge-person-1'',true)','42501');end $$;
reset role;rollback;
