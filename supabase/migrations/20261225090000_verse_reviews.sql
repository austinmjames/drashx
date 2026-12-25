-- Verse approvals (#160), beside the chapter approvals in 20261224211000_project_tools.sql.
-- Same switch, same people, same rules. A verse's status and its chapter's status do not change each other.
begin;
create table private.project_verse_reviews(
 project_id bigint not null references public.projects(id) on delete cascade,
 verse_id bigint not null references public.verses(id) on delete cascade,
 state text not null check(state in ('draft','in_review','changes_requested','approved')),
 revision integer not null default 1,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null,
 primary key(project_id,verse_id));
create index project_verse_reviews_verse on private.project_verse_reviews(verse_id);
alter table private.project_verse_reviews enable row level security;
revoke all on private.project_verse_reviews from public,anon,authenticated,service_role;

-- Every verse of one chapter, in order, with its status when it has one.
create function public.list_verse_reviews(p_project bigint,p_chapter bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then jsonb_build_object(
  'canEdit',private.can_edit(p_project),'canApprove',private.can_approve_project(p_project),
  'verses',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'label',v.number||coalesce(v.suffix,'')) order by v.number,v.suffix) from public.verses v where v.chapter_id=p_chapter),'[]'::jsonb),
  'reviews',coalesce((select jsonb_agg(jsonb_build_object('verseId',r.verse_id,'state',r.state,'revision',r.revision,'updatedAt',r.updated_at,'updatedBy',r.updated_by))
   from private.project_verse_reviews r join public.verses v on v.id=r.verse_id where r.project_id=p_project and v.chapter_id=p_chapter),'[]'::jsonb)) end
$$;
-- Same rules as lib/review-transitions.ts: capability first, then revision, then state.
create function public.transition_verse_review(p_project bigint,p_verse bigint,p_action text,p_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r private.project_verse_reviews%rowtype; starts text; ends text; needs text;
begin
 if not public.project_tools_available(p_project) then raise exception 'Project tools unavailable' using errcode='42501';end if;
 select x.starts,x.ends,x.needs into starts,ends,needs from (values
  ('submit','draft','in_review','edit'),('withdraw','in_review','draft','edit'),('resubmit','changes_requested','in_review','edit'),
  ('approve','in_review','approved','approve'),('request-changes','in_review','changes_requested','approve'),('reopen','approved','draft','approve')
 ) x(action,starts,ends,needs) where x.action=p_action;
 if starts is null or p_revision is null or not exists(select 1 from public.verses v where v.id=p_verse) then raise exception 'Invalid review action' using errcode='22023';end if;
 if (needs='edit' and not private.can_edit(p_project)) or (needs='approve' and not private.can_approve_project(p_project)) then
  raise exception 'Review action not allowed' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:verse-review:'||p_project||':'||p_verse,0));
 select * into r from private.project_verse_reviews v where v.project_id=p_project and v.verse_id=p_verse for update;
 if coalesce(r.revision,0)<>p_revision then raise exception 'Review changed' using errcode='40001';end if;
 if coalesce(r.state,'draft')<>starts then raise exception 'Review action does not apply' using errcode='22023';end if;
 insert into private.project_verse_reviews(project_id,verse_id,state,updated_by) values(p_project,p_verse,ends,auth.uid())
  on conflict(project_id,verse_id) do update set state=excluded.state,revision=private.project_verse_reviews.revision+1,updated_at=now(),updated_by=excluded.updated_by
  returning * into r;
 return jsonb_build_object('verseId',r.verse_id,'state',r.state,'revision',r.revision,'updatedAt',r.updated_at,'updatedBy',r.updated_by);
end $$;

revoke all on function public.list_verse_reviews(bigint,bigint) from public,anon,authenticated,service_role;
revoke all on function public.transition_verse_review(bigint,bigint,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.list_verse_reviews(bigint,bigint) to authenticated;
grant execute on function public.transition_verse_review(bigint,bigint,text,integer) to authenticated;
commit;
