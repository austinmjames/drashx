-- Site administrators and the message reports they review (#272).
-- No one is an administrator until the owner adds a row to private.site_admins.
-- No app function can add one. Reports stay readable if messages are switched off.
begin;
create table private.site_admins(
 user_id uuid primary key references auth.users(id) on delete cascade,
 added_at timestamptz not null default now()
);
alter table private.site_admins enable row level security;
revoke all on private.site_admins from public,anon,authenticated,service_role;
alter table private.message_reports add column closed_at timestamptz,add column closed_by uuid references auth.users(id) on delete set null;
create index message_reports_open_idx on private.message_reports(id desc) where closed_at is null;
create index message_reports_reported_idx on private.message_reports(reported_id);

create function private.is_site_admin() returns boolean
language sql stable security definer set search_path=''
as $$ select private.identity_card_actor_allowed() and exists(select 1 from private.site_admins a where a.user_id=auth.uid()) $$;
-- Null for everyone else, so the app can show nothing at all.
create function public.my_admin_access() returns jsonb
language sql stable security definer set search_path=''
as $$ select case when private.is_site_admin() then jsonb_build_object('openReports',(select count(*) from private.message_reports where closed_at is null)) end $$;
-- Only the copied message, the reason and the two accounts. Never the conversation, an email address or an account ID.
create function public.admin_message_reports(p_closed boolean default false,p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$ begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'reason',r.reason,'body',r.body,'at',r.created_at,'closedAt',r.closed_at,
   'sender',private.message_person(r.reported_id),'reporter',private.message_person(r.reporter_id),
   'senderReports',(select count(*) from private.message_reports x where x.reported_id=r.reported_id)) order by r.id desc),'[]'::jsonb)
  from (select * from private.message_reports m where (m.closed_at is not null)=coalesce(p_closed,false) and (p_before is null or m.id<p_before) order by m.id desc limit 51) r);
end $$;
create function public.admin_set_report_closed(p_report bigint,p_closed boolean) returns boolean
language plpgsql security definer set search_path='' as $$ begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 if p_closed is null then raise exception 'Invalid choice' using errcode='22023';end if;
 update private.message_reports set closed_at=case when p_closed then coalesce(closed_at,now()) end,closed_by=case when p_closed then coalesce(closed_by,auth.uid()) end where id=p_report;
 return found;
end $$;
revoke all on function private.is_site_admin(),public.my_admin_access(),public.admin_message_reports(boolean,bigint),public.admin_set_report_closed(bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.my_admin_access(),public.admin_message_reports(boolean,bigint),public.admin_set_report_closed(bigint,boolean) to authenticated;
commit;
