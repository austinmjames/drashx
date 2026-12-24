-- Optional cleanup of a removed collaborator's work (#279). Keeping everything stays the default.
-- Owner only. Articles are never touched. Everything happens in one transaction or not at all.
begin;
-- Restoring an earlier translation is only offered when the history proves who wrote it.
-- Each saved version records who replaced it, so its writer is whoever replaced the version before it.
create function private.member_translation_plan(p_project bigint,p_user uuid) returns table(verse_id bigint,restore jsonb)
language sql stable security definer set search_path='' as $$
 select t.verse_id,(
  select r.content from (select x.id,x.content,x.replaced_by,lag(x.replaced_by) over(order by x.id) writer,lag(x.id) over(order by x.id) earlier
    from private.project_revisions x where x.project_id=p_project and x.kind='translation' and x.entity_id=t.verse_id) r
  where r.earlier is not null and r.writer is not null and r.writer<>p_user
   -- Every version from here on must be this member's, with no unknown writer in between.
   and r.replaced_by=p_user and not exists(select 1 from private.project_revisions later where later.project_id=p_project and later.kind='translation' and later.entity_id=t.verse_id and later.id>r.id and later.replaced_by is distinct from p_user)
  order by r.id desc limit 1)
 from public.project_verse_translations t where t.project_id=p_project and t.is_edited and t.updated_by=p_user
$$;
create function private.member_commentary_plan(p_project bigint,p_user uuid) returns table(id bigint,skip boolean,replied boolean)
language sql stable security definer set search_path='' as $$
 select c.id,exists(select 1 from private.project_revisions r where r.project_id=p_project and r.kind='commentary' and r.entity_id=c.id and r.replaced_by is distinct from p_user),
  exists(select 1 from public.project_commentary_discussions d where d.commentary_id=c.id and d.author_id<>p_user)
 from public.commentaries c where c.project_id=p_project and c.author_id=p_user
$$;
create function private.member_cleanup_counts(p_project bigint,p_user uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'commentary',(select count(*) filter(where not skip) from private.member_commentary_plan(p_project,p_user)),
  'commentary_placeholders',(select count(*) filter(where not skip and replied) from private.member_commentary_plan(p_project,p_user)),
  'commentary_skipped',(select count(*) filter(where skip) from private.member_commentary_plan(p_project,p_user)),
  'replies',(select count(*) from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id where c.project_id=p_project and d.author_id=p_user),
  'translations',(select count(*) filter(where restore is not null) from private.member_translation_plan(p_project,p_user)),
  'translations_skipped',(select count(*) filter(where restore is null) from private.member_translation_plan(p_project,p_user)))
$$;
create function public.preview_member_cleanup(p_project bigint,p_user uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.is_owner(p_project) or p_user=auth.uid() or not exists(select 1 from public.project_members m where m.project_id=p_project and m.user_id=p_user and m.role<>'owner') then
  raise exception 'Only the project owner can remove a collaborator' using errcode='42501';end if;
 return private.member_cleanup_counts(p_project,p_user);
end $$;

create function public.remove_member_with_cleanup(p_project bigint,p_user uuid,p_expected jsonb,p_commentary boolean,p_replies boolean,p_translations boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare counts jsonb; note record; verse record;
begin
 if auth.uid() is null or not private.is_owner(p_project) or not public.has_current_legal_acceptance(auth.uid()) or p_user is null or p_user=auth.uid() then
  raise exception 'Only the project owner can remove a collaborator' using errcode='42501';end if;
 if p_commentary is null or p_replies is null or p_translations is null then raise exception 'Choose what to remove' using errcode='22023';end if;
 -- Remove access first, so nothing new arrives while the cleanup runs.
 perform 1 from public.projects where id=p_project for update;
 delete from public.project_members where project_id=p_project and user_id=p_user and role<>'owner';
 if not found then raise exception 'Collaborator not found' using errcode='42501';end if;
 perform 1 from public.commentaries where project_id=p_project and author_id=p_user order by id for update;
 perform 1 from public.project_verse_translations where project_id=p_project and updated_by=p_user order by verse_id for update;
 counts:=private.member_cleanup_counts(p_project,p_user);
 if counts is distinct from p_expected then raise exception 'This work changed since the preview' using errcode='40001';end if;
 if p_translations then
  for verse in select * from private.member_translation_plan(p_project,p_user) where restore is not null loop
   delete from public.project_verse_translation_footnotes n where n.project_id=p_project and n.verse_id=verse.verse_id;
   update public.project_verse_translations t set body=verse.restore->>'body',updated_by=auth.uid() where t.project_id=p_project and t.verse_id=verse.verse_id;
   insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) select p_project,verse.verse_id,(n->>'sort_order')::integer,n->>'body' from jsonb_array_elements(verse.restore->'notes') n;
  end loop;
 end if;
 if p_replies then
  delete from public.project_commentary_discussions d using public.commentaries c where c.id=d.commentary_id and c.project_id=p_project and d.author_id=p_user;
 end if;
 if p_commentary then
  for note in select * from private.member_commentary_plan(p_project,p_user) where not skip loop
   if exists(select 1 from public.project_commentary_discussions d where d.commentary_id=note.id) then
    -- Someone's replies remain, so the note stays as a neutral placeholder with nothing of the original.
    delete from private.work_publications where commentary_id=note.id;
    delete from private.work_link_shares where commentary_id=note.id;
    delete from public.commentary_footnotes where commentary_id=note.id;
    update public.commentaries set kind='note',title=null,lemma=null,body='This commentary was removed.',body_doc=null,end_verse_id=null where id=note.id;
    delete from private.project_revisions r where r.project_id=p_project and r.kind='commentary' and r.entity_id=note.id;
   else
    delete from public.commentaries where id=note.id;
   end if;
  end loop;
 end if;
 return counts;
end $$;
revoke all on function private.member_translation_plan(bigint,uuid),private.member_commentary_plan(bigint,uuid),private.member_cleanup_counts(bigint,uuid),public.preview_member_cleanup(bigint,uuid),public.remove_member_with_cleanup(bigint,uuid,jsonb,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.preview_member_cleanup(bigint,uuid),public.remove_member_with_cleanup(bigint,uuid,jsonb,boolean,boolean,boolean) to authenticated;
commit;
