-- AUS-363, #72: a page shared by link names the project it comes from, while that project is public.
-- Shares made before this stay as they were agreed to. Only a share whose author saw the new wording carries the name,
-- and making a replacement without that wording drops it again, because each submission sets a new consent time.
begin;
alter table private.work_link_shares add column project_named_for timestamptz;
comment on column private.work_link_shares.project_named_for is 'The author_consented_at that included naming the project when it is public.';

create function public.submit_link_share_with_project(p_project bigint,p_kind text,p_source bigint,p_revision bigint,p_source_hash text,p_byline text,p_project_tag text,p_religion_tag text,p_consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare answer uuid;
begin
 -- Every check is the ordinary submission's.
 answer:=public.submit_link_share(p_project,p_kind,p_source,p_revision,p_source_hash,p_byline,p_project_tag,p_religion_tag,p_consent);
 update private.work_link_shares s set project_named_for=s.author_consented_at where s.id=answer;
 return answer;
end $$;
revoke all on function public.submit_link_share_with_project(bigint,text,bigint,bigint,text,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.submit_link_share_with_project(bigint,text,bigint,bigint,text,text,text,text,boolean) to authenticated;

-- The name and address are the ones on the project's own public page, and go when that page does.
create or replace function public.read_link_share(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(v)||coalesce((select jsonb_build_object('project',jsonb_build_object('public_id',pp.public_id,'title',pp.title))
  from private.work_link_shares s join public.projects p on p.id=s.project_id join private.project_publications pp on pp.project_id=p.id
  where s.id=v.id and s.project_named_for=s.author_consented_at and pp.published and pp.consented_by=p.owner_id and pp.consented_at is not null and private.project_publication_enabled()),'{}'::jsonb)
 from private.visible_link_shares v where v.id=p_id
$$;
revoke all on function public.read_link_share(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_link_share(uuid) to anon,authenticated;
commit;
