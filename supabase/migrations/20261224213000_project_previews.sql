-- Owner-chosen sample cards on a public project page (#577).
-- Only stores which published copies are featured. Whether a copy is public is checked on every read.
begin;
create table private.project_previews(
 project_id bigint primary key references public.projects(id) on delete cascade,
 work_ids uuid[] not null default '{}' check(cardinality(work_ids)<=8 and array_position(work_ids,null) is null),
 revision bigint not null default 1,
 updated_at timestamptz not null default now()
);
alter table private.project_previews enable row level security;
revoke all on private.project_previews from public,anon,authenticated,service_role;

-- Public read. Withdrawn, unapproved and hidden work drops out here without touching the saved choice.
create function public.list_project_previews(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'reference',w.reference,'byline',w.byline,'published_at',w.published_at,'kind',w.kind,'opening',left(w.body,1200),'long',char_length(w.body)>1200) order by c.place),'[]'::jsonb)
 from private.project_publications s join public.projects o on o.id=s.project_id join private.project_previews p on p.project_id=s.project_id
 cross join lateral unnest(p.work_ids) with ordinality c(id,place) join private.visible_public_works w on w.id=c.id and w.project_public_id=s.public_id
 where s.public_id=p_public_id and s.published and s.consented_by=o.owner_id and s.show_public_works
$$;

create function public.my_project_previews(p_project bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.is_owner(p_project) then raise exception 'Only the project owner can choose previews' using errcode='42501';end if;
 return jsonb_build_object('revision',coalesce((select revision from private.project_previews where project_id=p_project),0),
  'shown',coalesce((select published and show_public_works from private.project_publications where project_id=p_project),false),
  'works',coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'reference',w.reference,'byline',w.byline,'published_at',w.published_at,'kind',w.kind,'place',array_position(p.work_ids,w.id)) order by array_position(p.work_ids,w.id) nulls last,w.published_at desc,w.id)
   from private.project_publications s join private.visible_public_works w on w.project_public_id=s.public_id left join private.project_previews p on p.project_id=s.project_id where s.project_id=p_project),'[]'::jsonb));
end $$;

create function public.save_project_previews(p_project bigint,p_revision bigint,p_ids uuid[]) returns bigint
language plpgsql security definer set search_path='' as $$
declare current bigint;
begin
 if auth.uid() is null or not private.is_owner(p_project) or not public.has_current_legal_acceptance(auth.uid()) then raise exception 'Only the project owner can choose previews' using errcode='42501';end if;
 if p_ids is null or p_revision is null or cardinality(p_ids)>8 or cardinality(p_ids)<>(select count(distinct x) from unnest(p_ids) x)
  or (select count(*) from private.visible_public_works w join private.project_publications s on s.public_id=w.project_public_id where s.project_id=p_project and w.id=any(p_ids))<>cardinality(p_ids) then
  raise exception 'Choose up to eight published pieces from this project' using errcode='22023';
 end if;
 perform 1 from public.projects where id=p_project for update;
 select revision into current from private.project_previews where project_id=p_project;
 if coalesce(current,0)<>p_revision then raise exception 'Previews changed elsewhere' using errcode='40001';end if;
 insert into private.project_previews(project_id,work_ids) values(p_project,p_ids)
  on conflict(project_id) do update set work_ids=excluded.work_ids,revision=private.project_previews.revision+1,updated_at=now();
 return p_revision+1;
end $$;
revoke all on function public.list_project_previews(uuid),public.my_project_previews(bigint),public.save_project_previews(bigint,bigint,uuid[]) from public,anon,authenticated;
grant execute on function public.list_project_previews(uuid) to anon,authenticated;
grant execute on function public.my_project_previews(bigint),public.save_project_previews(bigint,bigint,uuid[]) to authenticated;
commit;
