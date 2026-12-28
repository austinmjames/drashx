-- Chapter history (#153). Extends the version history in 20261224211000, which is still switched off by
-- private.project_tool_controls. Adds a chapter filter, keeps footnote-only edits, and makes a restore
-- replace only the wording the person was shown.
begin;

-- One rule for keeping earlier wording, shared by the text and footnote triggers.
create function private.keep_entry_revision(p_project bigint,p_kind text,p_row jsonb) returns void language plpgsql security definer set search_path='' as $$
declare entity bigint; kept jsonb; latest private.project_revisions%rowtype;
begin
 if p_row is null or not private.project_tools_on() or (p_kind='translation' and not (p_row->>'is_edited')::boolean) then return;end if;
 -- Deleting a project removes its footnotes too; there is no history left to add to.
 if not exists(select 1 from public.projects p where p.id=p_project) then return;end if;
 entity:=case when p_kind='translation' then (p_row->>'verse_id')::bigint else (p_row->>'id')::bigint end;
 kept:=private.project_entry_content(p_kind,p_row);
 select * into latest from private.project_revisions r where r.project_id=p_project and r.kind=p_kind and r.entity_id=entity order by r.id desc limit 1;
 if latest.id is not null and (latest.content=kept or (latest.replaced_by is not distinct from auth.uid() and latest.replaced_at>now()-interval '10 minutes')) then return;end if;
 perform private.add_project_revision(p_project,p_kind,entity,kept);
end $$;
create or replace function private.keep_project_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform private.keep_entry_revision(old.project_id,tg_argv[0],to_jsonb(old));
 return null;
end $$;
-- Runs before the footnote changes, while the earlier wording is still whole. A deleted entry has no row left to keep.
create function private.keep_footnote_revision() returns trigger language plpgsql security definer set search_path='' as $$
declare entry jsonb;
begin
 if private.project_tools_on() then
  if tg_argv[0]='commentary' then select to_jsonb(c) into entry from public.commentaries c where c.id=(to_jsonb(old)->>'commentary_id')::bigint;
  else select to_jsonb(t) into entry from public.project_verse_translations t where t.project_id=(to_jsonb(old)->>'project_id')::bigint and t.verse_id=(to_jsonb(old)->>'verse_id')::bigint;end if;
  perform private.keep_entry_revision((entry->>'project_id')::bigint,tg_argv[0],entry);
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
create trigger keep_commentary_footnote_edit before update of body on public.commentary_footnotes for each row
 when (old.body is distinct from new.body) execute function private.keep_footnote_revision('commentary');
create trigger keep_commentary_footnote_removal before delete on public.commentary_footnotes for each row execute function private.keep_footnote_revision('commentary');
create trigger keep_translation_footnote_edit before update of body on public.project_verse_translation_footnotes for each row
 when (old.body is distinct from new.body) execute function private.keep_footnote_revision('translation');
create trigger keep_translation_footnote_removal before delete on public.project_verse_translation_footnotes for each row execute function private.keep_footnote_revision('translation');

create function private.project_entry_row(p_project bigint,p_kind text,p_entity bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case p_kind
  when 'commentary' then (select to_jsonb(c) from public.commentaries c where c.id=p_entity and c.project_id=p_project)
  when 'article' then (select to_jsonb(a) from public.chapter_intro_articles a where a.id=p_entity and a.project_id=p_project)
  when 'translation' then (select to_jsonb(t) from public.project_verse_translations t where t.verse_id=p_entity and t.project_id=p_project) end
$$;
create function private.can_restore_entry(p_project bigint,p_kind text,p_author uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(private.can_edit(p_project),false) and coalesce(case p_kind when 'commentary' then private.can_edit_verse_post(p_project,p_author)
  when 'translation' then private.has_project_permission(p_project,'edit_translation') else true end,false)
$$;

-- The list says what changed, where, when and by whom. Wording is read one version at a time.
drop function public.list_project_revisions(bigint,bigint,text,bigint);
create function public.list_project_revisions(p_project bigint,p_before bigint default null,p_kind text default null,p_entity bigint default null,p_chapter bigint default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) and private.can_edit(p_project) then coalesce((select jsonb_agg(x.item order by x.id desc) from (
  select r.id,jsonb_build_object('id',r.id,'kind',r.kind,'entityId',r.entity_id,'title',coalesce(a.title,c.title,''),
   'replacedAt',r.replaced_at,'replacedBy',r.replaced_by,'canRestore',private.can_restore_entry(p_project,r.kind,c.author_id),
   'reference',case when ch.id is not null then jsonb_build_object('slug',b.slug,'title',b.title,'chapter',ch.number,'verse',v.number||v.suffix) end) item
  from private.project_revisions r
  left join public.commentaries c on r.kind='commentary' and c.id=r.entity_id
  left join public.chapter_intro_articles a on r.kind='article' and a.id=r.entity_id
  left join public.verses v on v.id=case when r.kind='translation' then r.entity_id else c.verse_id end
  left join public.chapters ch on ch.id=coalesce(v.chapter_id,a.chapter_id) left join public.books b on b.id=ch.book_id
  where r.project_id=p_project and (p_before is null or r.id<p_before) and (p_kind is null or r.kind=p_kind) and (p_entity is null or r.entity_id=p_entity)
   and (p_chapter is null or ch.id=p_chapter)
  order by r.id desc limit 30) x),'[]'::jsonb) end
$$;
-- `seen` identifies the current wording shown beside the earlier one. A restore must hand it back.
create or replace function public.read_project_revision(p_project bigint,p_revision bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',r.kind,'entityId',r.entity_id,'content',r.content,'current',now_.content,'seen',md5(now_.content::text)) from private.project_revisions r
 cross join lateral (select private.project_entry_content(r.kind,private.project_entry_row(p_project,r.kind,r.entity_id)) content) now_
 where r.project_id=p_project and r.id=p_revision and public.project_tools_available(p_project) and private.can_edit(p_project)
$$;

-- Called just before a restore. Refuses if the entry changed since it was shown, and keeps the wording being replaced however recent.
drop function public.keep_current_wording(bigint,text,bigint);
create function public.keep_seen_wording(p_project bigint,p_kind text,p_entity bigint,p_seen text) returns boolean language plpgsql security definer set search_path='' as $$
declare entry jsonb; content jsonb;
begin
 if not public.project_tools_available(p_project) then raise exception 'Project tools unavailable' using errcode='42501';end if;
 -- Lock before reading, so an edit in progress finishes first and is then noticed.
 if p_kind='commentary' then perform 1 from public.commentaries c where c.id=p_entity and c.project_id=p_project for update;
 elsif p_kind='article' then perform 1 from public.chapter_intro_articles a where a.id=p_entity and a.project_id=p_project for update;
 elsif p_kind='translation' then perform 1 from public.project_verse_translations t where t.verse_id=p_entity and t.project_id=p_project for update;end if;
 entry:=private.project_entry_row(p_project,p_kind,p_entity);
 if not private.can_restore_entry(p_project,p_kind,(entry->>'author_id')::uuid) then raise exception 'Cannot restore this entry' using errcode='42501';end if;
 if entry is null then return false;end if;
 content:=private.project_entry_content(p_kind,entry);
 if p_seen is distinct from md5(content::text) then raise exception 'Entry changed since it was shown' using errcode='40001';end if;
 -- A translation that follows the base has no wording of its own to keep.
 if p_kind='translation' and not (entry->>'is_edited')::boolean then return true;end if;
 if (select r.content from private.project_revisions r where r.project_id=p_project and r.kind=p_kind and r.entity_id=p_entity order by r.id desc limit 1) is distinct from content then
  perform private.add_project_revision(p_project,p_kind,p_entity,content);
 end if;
 return true;
end $$;
-- Commentary saves carry no version check, so the check, the kept copy and the save happen together here.
-- Runs with the person's own rights. The author never changes.
create function public.restore_commentary_wording(p_project bigint,p_entry bigint,p_seen text,p_style text,p_title text,p_body text,p_document jsonb,p_end bigint,p_notes jsonb) returns bigint
language plpgsql security invoker set search_path='' as $$
declare v_verse bigint;
begin
 select c.verse_id into v_verse from public.commentaries c where c.id=p_entry and c.project_id=p_project;
 if v_verse is null then return null;end if;
 -- Same order as the studio save: passage first, then the entry.
 perform pg_advisory_xact_lock(hashtextextended('drashx:studio:'||p_project||':'||v_verse,0));
 if not public.keep_seen_wording(p_project,'commentary',p_entry,p_seen) then return null;end if;
 perform public.studio_save_commentary(p_project,v_verse,p_entry,p_style,p_title,p_body,p_document,p_end,p_notes);
 -- Footnotes added since then belong to the wording that was just kept.
 delete from public.commentary_footnotes f where f.commentary_id=p_entry
  and not exists(select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer) where n.sort_order=f.sort_order);
 return p_entry;
end $$;

do $$ declare f text; begin
 foreach f in array array['private.keep_entry_revision(bigint,text,jsonb)','private.keep_footnote_revision()','private.project_entry_row(bigint,text,bigint)','private.can_restore_entry(bigint,text,uuid)'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
 foreach f in array array['public.list_project_revisions(bigint,bigint,text,bigint,bigint)','public.keep_seen_wording(bigint,text,bigint,text)','public.restore_commentary_wording(bigint,bigint,text,text,text,text,jsonb,bigint,jsonb)'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
  execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
commit;
