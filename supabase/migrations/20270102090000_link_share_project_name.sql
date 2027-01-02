-- AUS-363, #72: a page shared by link may name its project only under both parties' exact-copy consent.
-- Existing clients and links keep their original consent. The opaque link ID rotates on every replacement,
-- unlike transaction timestamps, so earlier consent can never accidentally carry over to the next copy.
begin;
alter table private.work_link_shares add column project_named_for uuid, add column project_name_approved_for uuid;
comment on column private.work_link_shares.project_named_for is 'Opaque share ID whose author consent included naming the project.';
comment on column private.work_link_shares.project_name_approved_for is 'Opaque share ID whose current owner consent included naming the project.';

create function public.submit_link_share_with_project(p_project bigint,p_kind text,p_source bigint,p_revision bigint,p_source_hash text,p_byline text,p_project_tag text,p_religion_tag text,p_consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare answer uuid;
begin
 -- The existing submission locks and validates the author, owner, source, revision and exact copy.
 answer:=public.submit_link_share(p_project,p_kind,p_source,p_revision,p_source_hash,p_byline,p_project_tag,p_religion_tag,p_consent);
 if answer is not null then
  update private.work_link_shares s set project_named_for=answer,
   project_name_approved_for=case when s.state='shared' and s.approved_owner=auth.uid() then answer end
   where s.id=answer and s.author_id=auth.uid();
 end if;
 return answer;
end $$;
revoke all on function public.submit_link_share_with_project(bigint,text,bigint,bigint,text,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.submit_link_share_with_project(bigint,text,bigint,bigint,text,text,text,text,boolean) to authenticated;

create function public.approve_link_share_with_project(p_id uuid,p_revision bigint,p_consent boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 -- The existing approval validates the current owner, source/hash, pending state, exact revision and consent.
 if not public.approve_link_share(p_id,p_revision,p_consent) then return false;end if;
 update private.work_link_shares s set project_name_approved_for=p_id
  where s.id=p_id and s.project_named_for=p_id and s.state='shared' and s.approved_owner=auth.uid();
 return true;
end $$;
revoke all on function public.approve_link_share_with_project(uuid,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.approve_link_share_with_project(uuid,bigint,boolean) to authenticated;

-- The exact approved link carries both consent markers. The public identity is available only while the
-- project's own reviewed public page remains available; no private field or manuscript identity is emitted.
create or replace function public.read_link_share(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(v)||coalesce((select jsonb_build_object('project',jsonb_build_object('public_id',pp.public_id,'title',pp.title))
  from private.work_link_shares s join public.projects p on p.id=s.project_id join private.project_publications pp on pp.project_id=p.id
  where s.id=v.id and s.project_named_for=s.id and s.project_name_approved_for=s.id
   and pp.published and pp.consented_by=p.owner_id and pp.consented_at is not null and private.project_publication_enabled()),'{}'::jsonb)
 from private.visible_link_shares v where v.id=p_id
$$;
revoke all on function public.read_link_share(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_link_share(uuid) to anon,authenticated;
commit;
