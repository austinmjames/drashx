-- AUS-284: site administrators review published-book listings.
-- Adds only a guarded list and a guarded decision over the existing contract.
-- The two switches stay off. Decision evidence is restricted to site admins.
begin;
-- Only what a reviewer needs: the public fields, the exact revision and the work
-- key. No account, consent time or other project data.
create function public.admin_published_books(p_state text default 'pending',p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$ begin
 if private.is_site_admin() is not true then raise exception 'Not available' using errcode='42501';end if;
 if p_state is null or p_state not in ('pending','approved','declined') then raise exception 'Invalid queue' using errcode='22023';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('project_id',l.project_id,'revision',l.revision,'public_id',l.public_id,'url',l.url,
   'title',l.title,'author_name',l.author_name,'blurb',l.blurb,'showcase_requested',l.showcase_requested,'reviewed',l.reviewed_at is not null,'work_key',l.work_key,
   'declined_reason',l.declined_reason,'review_evidence',l.review_evidence) order by l.project_id),'[]'::jsonb)
  from (select b.*,s.public_id from private.published_book_listings b join public.projects p on p.id=b.project_id
    join private.project_publications s on s.project_id=b.project_id
    where b.url is not null and b.configured_owner=p.owner_id and s.published and s.consented_by=p.owner_id
     and (case when b.reviewed_at is not null then 'approved' when b.declined_at is not null then 'declined' else 'pending' end)=p_state and b.project_id>coalesce(p_after,0)
    order by b.project_id limit 51) l);
end $$;
-- The maintenance function checks the revision, the switches, the publication and
-- the work key under its own locks. False means the listing moved on.
create function public.admin_review_published_book(p_project bigint,p_revision bigint,p_decision text,p_work_key text,p_evidence jsonb,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$ begin
 if private.is_site_admin() is not true then raise exception 'Not available' using errcode='42501';end if;
 return private.review_published_book(p_project,p_revision,p_decision,p_work_key,p_evidence,p_reason,auth.uid());
end $$;
revoke all on function public.admin_published_books(text,bigint),public.admin_review_published_book(bigint,bigint,text,text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.admin_published_books(text,bigint),public.admin_review_published_book(bigint,bigint,text,text,jsonb,text) to authenticated;
commit;
