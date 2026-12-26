begin;
insert into auth.users(id,email) values('a1000000-0000-4000-8000-000000000001','analytics-one@example.test'),('a1000000-0000-4000-8000-000000000002','analytics-two@example.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true),set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into public.analytics_choices values('a1000000-0000-4000-8000-000000000001','allow',2,now());
insert into public.analytics_choices values('a1000000-0000-4000-8000-000000000001','decline',2,now()) on conflict(user_id) do update set choice=excluded.choice;
do $$ begin
  if (select choice from public.analytics_choices)<>'decline' then raise exception 'a member cannot change their choice';end if;
  begin insert into public.analytics_choices values('a1000000-0000-4000-8000-000000000002','allow',2,now());raise exception 'saved a choice for someone else';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true),set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.analytics_choices) then raise exception 'another member can read the choice';end if;
  update public.analytics_choices set choice='allow';if found then raise exception 'another member can change the choice';end if;
end $$;
set local role anon;
do $$ begin perform 1 from public.analytics_choices;raise exception 'a visitor can read choices';exception when insufficient_privilege then null;end $$;
rollback;
