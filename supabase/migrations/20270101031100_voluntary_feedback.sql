-- AUS-278: voluntary feedback and explicitly consented public reviews.
-- No collection until enabled; homepage is independently disabled.
begin;
set local lock_timeout='5s';
create table private.feedback_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 public_enabled boolean not null default false
);
insert into private.feedback_controls default values;
create table private.user_feedback(
 id bigint generated always as identity primary key,
 user_id uuid not null unique references auth.users(id) on delete cascade,
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 request_id uuid not null,
 rating integer check(rating between 1 and 5),
 comment text check(char_length(comment)<=1000),
 public_opt_in boolean not null default false,
 display_name text check(char_length(display_name) between 1 and 99),
 surface text check(surface in ('reader','writing','export','research','account','other')),
 internal_at_submission boolean not null,
 moderation_status text not null default 'pending' check(moderation_status in ('pending','approved','hidden')),
 moderation_reason text check(moderation_reason in ('spam','privacy','off-topic','incentivized','other')),
 featured boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((rating is not null and surface is not null) or
       (rating is null and comment is null and surface is null and not public_opt_in and not featured and display_name is null)),
 check((public_opt_in and display_name is not null) or (not public_opt_in and display_name is null)),
 check(not featured or (public_opt_in and moderation_status='approved' and rating is not null)),
 check((moderation_status='hidden')=(moderation_reason is not null))
);
create index feedback_created_idx on private.user_feedback(created_at desc,id desc) where rating is not null;
create index feedback_public_idx on private.user_feedback(featured desc,id desc)
 where public_opt_in and moderation_status='approved' and rating is not null and not internal_at_submission;
alter table private.feedback_controls enable row level security;
alter table private.user_feedback enable row level security;
revoke all on private.feedback_controls,private.user_feedback from public,anon,authenticated,service_role;
revoke all on sequence private.user_feedback_id_seq from public,anon,authenticated,service_role;

create function private.feedback_actor() returns boolean language sql stable set search_path='' as $$
 select coalesce(auth.jwt()->>'is_anonymous','false')<>'true' and coalesce(private.identity_card_actor_allowed(),false)
 and exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
$$;
create function private.feedback_internal(p_id uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from private.admin_internal_accounts where user_id=p_id)
$$;
create function private.feedback_admitted() returns boolean language sql stable set search_path='' as $$
 select private.feedback_actor() and coalesce(private.community_actor_allowed(),false)
 and coalesce((select enabled from private.feedback_controls where singleton),false)
$$;
create function private.feedback_owner_record() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rec private.user_feedback%rowtype;
begin
 if not private.feedback_actor() then raise exception 'Feedback not available' using errcode='42501';end if;
 select * into rec from private.user_feedback where user_id=auth.uid();
 return jsonb_build_object('canSubmit',private.feedback_admitted(),'revision',coalesce(rec.revision,0),
  'rating',rec.rating,'comment',rec.comment,'publicOptIn',coalesce(rec.public_opt_in,false),
  'displayName',rec.display_name,'surface',rec.surface,'moderationStatus',case when rec.rating is not null then rec.moderation_status end);
end$$;

-- All writes for a person are serialized; admin moderation locks the same row
-- and uses an exact current revision. Never auto-publish an edited review.
-- A deletion retains only a revision tombstone to reject stale network retries;
-- all content and public consent are removed. Account deletion cascades it.
create function private.feedback_save(p_revision bigint,p_request uuid,p_rating integer,p_comment text,p_public boolean,p_name text,p_surface text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior private.user_feedback%rowtype; normalized_comment text; normalized_name text;
begin
 if not private.feedback_admitted() then raise exception 'Feedback not available' using errcode='42501';end if;
 if p_revision is null or p_revision not between 0 and 9007199254740990 or p_request is null
  or p_rating is null or p_rating not between 1 and 5 or p_public is null or p_surface is null
  or p_surface not in ('reader','writing','export','research','account','other')
  or char_length(coalesce(p_comment,''))>1000 or char_length(coalesce(p_name,''))>99
  or (p_public and (p_name is null or p_name !~ '[^[:space:]]' or p_name ~ '[@<>[:cntrl:]]' or p_name ~* '(https?://|www\.)'))
  or (not p_public and p_name is not null) then raise exception 'Invalid feedback' using errcode='22023';end if;
 normalized_comment:=nullif(btrim(p_comment),''); normalized_name:=case when p_public then btrim(p_name) end;
 perform pg_advisory_xact_lock(hashtextextended('drashx:feedback:'||actor,0));
 select * into prior from private.user_feedback where user_id=actor for update;
 if found and prior.request_id=p_request then
  if prior.rating is not distinct from p_rating and prior.comment is not distinct from normalized_comment and
   prior.public_opt_in=p_public and prior.display_name is not distinct from normalized_name and prior.surface=p_surface
   then return private.feedback_owner_record();end if;
  raise exception 'Request already used' using errcode='40001';
 end if;
 if coalesce(prior.revision,0)<>p_revision then raise exception 'Feedback changed' using errcode='40001';end if;
 insert into private.user_feedback(user_id,revision,request_id,rating,comment,public_opt_in,display_name,surface,internal_at_submission)
 values(actor,p_revision+1,p_request,p_rating,normalized_comment,p_public,normalized_name,p_surface,
  private.feedback_internal(actor))
 on conflict(user_id) do update set revision=excluded.revision,request_id=excluded.request_id,rating=excluded.rating,
  comment=excluded.comment,public_opt_in=excluded.public_opt_in,display_name=excluded.display_name,surface=excluded.surface,
  internal_at_submission=private.user_feedback.internal_at_submission or excluded.internal_at_submission,
  moderation_status='pending',moderation_reason=null,featured=false,updated_at=now(),
  created_at=case when private.user_feedback.rating is null then now() else private.user_feedback.created_at end;
 return private.feedback_owner_record();
end$$;

-- Withdrawal and deletion remain available when collection is disabled or
-- legal acceptance has changed. They do not create a feedback row.
create function private.feedback_remove(p_revision bigint,p_request uuid,p_delete boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior private.user_feedback%rowtype;
begin
 if not private.feedback_actor() then raise exception 'Feedback not available' using errcode='42501';end if;
 if p_revision is null or p_revision not between 0 and 9007199254740990 or p_request is null or p_delete is null
  then raise exception 'Invalid request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:feedback:'||actor,0));
 select * into prior from private.user_feedback where user_id=actor for update;
 if not found then return private.feedback_owner_record();end if;
 if prior.request_id=p_request and (case when p_delete then prior.rating is null else not prior.public_opt_in end)
  then return private.feedback_owner_record();end if;
 if prior.request_id=p_request or prior.revision<>p_revision then raise exception 'Feedback changed' using errcode='40001';end if;
 update private.user_feedback set revision=prior.revision+1,request_id=p_request,
  rating=case when p_delete then null else prior.rating end,comment=case when p_delete then null else prior.comment end,
  surface=case when p_delete then null else prior.surface end,public_opt_in=false,display_name=null,featured=false,
  moderation_status='pending',moderation_reason=null,updated_at=now() where user_id=actor;
 return private.feedback_owner_record();
end$$;

-- Current internal classification, account confirmation/liveness and explicit
-- publication consent are rechecked for every public read. No free-form URLs.
create function private.feedback_public_eligible(f private.user_feedback) returns boolean
language sql stable set search_path='' as $$
 select f.rating is not null and f.public_opt_in and f.moderation_status='approved'
 and not f.internal_at_submission and not private.feedback_internal(f.user_id)
 and exists(select 1 from auth.users u where u.id=f.user_id and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true'
  and to_jsonb(u)->>'deleted_at' is null
  and (nullif(to_jsonb(u)->>'banned_until','') is null or (to_jsonb(u)->>'banned_until')::timestamptz<=now())
  and (to_jsonb(u)->>'email_confirmed_at' is not null or to_jsonb(u)->>'phone_confirmed_at' is not null))
$$;
create function private.feedback_public_reviews(p_offset integer,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare answer jsonb;
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then
  raise exception 'Invalid page' using errcode='22023';end if;
 if not coalesce((select enabled and public_enabled from private.feedback_controls where singleton),false) then
  return jsonb_build_object('visible',false,'reviews','[]'::jsonb);end if;
 with eligible as materialized (
  select f.id,f.rating,f.comment,f.display_name,f.featured from private.user_feedback f
   where f.rating is not null and f.public_opt_in and f.moderation_status='approved'
    and not f.internal_at_submission and private.feedback_public_eligible(f)
 ), totals as (select count(*) n,round(avg(rating)::numeric,1) average from eligible),
 page as (select * from eligible order by featured desc,id desc offset p_offset limit p_limit)
 select case when t.n<5 then jsonb_build_object('visible',false,'reviews','[]'::jsonb)
  else jsonb_build_object('visible',true,'count',t.n,'average',t.average,'schemaCandidate',t.n>=10,
   'reviews',coalesce((select jsonb_agg(jsonb_build_object('rating',p.rating,'comment',p.comment,'displayName',p.display_name,'featured',p.featured)
     order by p.featured desc,p.id desc) from page p),'[]'::jsonb),'hasMore',t.n>p_offset::bigint+p_limit) end
 into answer from totals t;
 return answer;
end$$;

create function private.feedback_admin_list(p_from date,p_to date,p_cohort text,p_before bigint,p_limit integer,p_surface text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(private.is_site_admin(),false) then raise exception 'Not available' using errcode='42501';end if;
 if p_from is null or p_to is null or p_from>p_to or p_to-p_from>365 or p_cohort is null
  or p_cohort not in ('all','external','internal') or p_limit is null or p_limit not between 1 and 50
  or (p_before is not null and p_before<1) or (p_surface is not null and p_surface not in ('reader','writing','export','research','account','other')) then raise exception 'Invalid filter' using errcode='22023';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'revision',f.revision,'rating',f.rating,
  'comment',f.comment,'publicOptIn',f.public_opt_in,'displayName',f.display_name,'internal',f.internal,
  'surface',f.surface,'createdAt',f.created_at,'updatedAt',f.updated_at,'moderationStatus',f.moderation_status,
  'moderationReason',f.moderation_reason,'featured',f.featured) order by f.id desc),'[]'::jsonb)
  from (select x.*,x.internal_at_submission or private.feedback_internal(x.user_id) internal
    from private.user_feedback x where x.rating is not null and x.created_at>=p_from::timestamp at time zone 'UTC'
    and x.created_at<(p_to+1)::timestamp at time zone 'UTC'
    and (p_before is null or x.id<p_before)
    and (p_surface is null or x.surface=p_surface)
    and (p_cohort='all' or (x.internal_at_submission or private.feedback_internal(x.user_id))=(p_cohort='internal'))
    order by x.id desc limit p_limit) f);
end$$;
create function private.feedback_admin_moderate(p_id bigint,p_revision bigint,p_status text,p_reason text,p_featured boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare prior private.user_feedback%rowtype;
begin
 if not coalesce(private.is_site_admin(),false) then raise exception 'Not available' using errcode='42501';end if;
 if p_id is null or p_revision is null or p_status is null or p_status not in ('pending','approved','hidden')
  or (p_status='hidden' and (p_reason is null or p_reason not in ('spam','privacy','off-topic','incentivized','other')))
  or (p_status<>'hidden' and p_reason is not null) or p_featured is null
  or (p_featured and p_status<>'approved') then raise exception 'Invalid moderation' using errcode='22023';end if;
 -- Global pin lock preserves the four-quote cap under concurrent admins.
 perform pg_advisory_xact_lock(hashtextextended('drashx:feedback:moderation',0));
 select * into prior from private.user_feedback where id=p_id and rating is not null for update;
 if not found or prior.revision<>p_revision then raise exception 'Feedback changed' using errcode='40001';end if;
 if p_status='approved' and (not prior.public_opt_in or prior.internal_at_submission or private.feedback_internal(prior.user_id))
  then raise exception 'Review not eligible' using errcode='22023';end if;
 if p_featured and (select count(*) from private.user_feedback where featured and id<>p_id)>=4 then
  raise exception 'At most four featured reviews' using errcode='22023';end if;
 update private.user_feedback set moderation_status=p_status,moderation_reason=p_reason,featured=p_featured,
  revision=prior.revision+1,updated_at=now() where id=p_id;
 return true;
end$$;

-- The API exposes invoker wrappers only. Direct definer access is restricted
-- to these actor-specific, carefully scoped operations in the private schema.
create function public.my_feedback() returns jsonb language sql stable security invoker set search_path='' as $$select private.feedback_owner_record()$$;
create function public.save_my_feedback(p_revision bigint,p_request uuid,p_rating integer,p_comment text,p_public boolean,p_name text,p_surface text)
returns jsonb language sql security invoker set search_path='' as $$select private.feedback_save(p_revision,p_request,p_rating,p_comment,p_public,p_name,p_surface)$$;
create function public.remove_my_feedback(p_revision bigint,p_request uuid,p_delete boolean)
returns jsonb language sql security invoker set search_path='' as $$select private.feedback_remove(p_revision,p_request,p_delete)$$;
create function public.read_public_feedback(p_offset integer default 0,p_limit integer default 12)
returns jsonb language sql stable security invoker set search_path=''
return private.feedback_public_reviews(p_offset,p_limit);
create function public.admin_feedback(p_from date,p_to date,p_cohort text default 'all',p_before bigint default null,p_limit integer default 50,p_surface text default null)
returns jsonb language sql stable security invoker set search_path='' as $$select private.feedback_admin_list(p_from,p_to,p_cohort,p_before,p_limit,p_surface)$$;
create function public.admin_moderate_feedback(p_id bigint,p_revision bigint,p_status text,p_reason text,p_featured boolean)
returns boolean language sql security invoker set search_path='' as $$select private.feedback_admin_moderate(p_id,p_revision,p_status,p_reason,p_featured)$$;

revoke all on function private.feedback_actor(),private.feedback_internal(uuid),private.feedback_admitted(),
 private.feedback_public_eligible(private.user_feedback),private.feedback_owner_record(),
 private.feedback_save(bigint,uuid,integer,text,boolean,text,text),private.feedback_remove(bigint,uuid,boolean),
 private.feedback_public_reviews(integer,integer),private.feedback_admin_list(date,date,text,bigint,integer,text),
 private.feedback_admin_moderate(bigint,bigint,text,text,boolean),
 public.my_feedback(),public.save_my_feedback(bigint,uuid,integer,text,boolean,text,text),
 public.remove_my_feedback(bigint,uuid,boolean),public.read_public_feedback(integer,integer),
 public.admin_feedback(date,date,text,bigint,integer,text),public.admin_moderate_feedback(bigint,bigint,text,text,boolean)
 from public,anon,authenticated,service_role;
grant execute on function private.feedback_owner_record(),private.feedback_save(bigint,uuid,integer,text,boolean,text,text),
 private.feedback_remove(bigint,uuid,boolean),private.feedback_admin_list(date,date,text,bigint,integer,text),
 private.feedback_admin_moderate(bigint,bigint,text,text,boolean),public.my_feedback(),
 public.save_my_feedback(bigint,uuid,integer,text,boolean,text,text),public.remove_my_feedback(bigint,uuid,boolean),
 public.admin_feedback(date,date,text,bigint,integer,text),public.admin_moderate_feedback(bigint,bigint,text,text,boolean) to authenticated;
grant execute on function private.feedback_public_reviews(integer,integer),public.read_public_feedback(integer,integer) to anon,authenticated;
commit;
