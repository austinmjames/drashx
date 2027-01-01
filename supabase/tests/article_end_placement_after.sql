-- Restore the actual signed old archive after the migration; then round-trip a new one.
begin;
select set_config('dx.qa.article.old_archive',(select archive from private.qa_article_end_archive),true);
select set_config('dx.qa.article.old_project',(select id::text from public.projects where slug='qa-article-end-archive-old'),true);
select set_config('request.jwt.claim.sub','13535000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ declare old_archive text:=current_setting('dx.qa.article.old_archive');new_archive text;old_project bigint:=current_setting('dx.qa.article.old_project')::bigint;
begin
 if public.preview_project_backup(old_archive)->'blockers' <> '[]'::jsonb then raise exception 'Old archive blocked';end if;
 if public.restore_project_backup(old_archive,'Restored old','qa-article-end-archive-restored','13535000-0000-4000-8000-000000000010')<>'qa-article-end-archive-restored' then raise exception 'Old archive restore failed';end if;
 if not public.place_intro_article((select id from public.chapter_intro_articles where project_id=old_project and title='Old article'),true) then raise exception 'Place source failed';end if;
 new_archive:=public.download_project_backup(old_project);
 if new_archive::jsonb#>>'{payload,rows,chapter_intro_articles,0,at_end}' is distinct from 'true' then raise exception 'New archive omits placement';end if;
 if public.restore_project_backup(new_archive,'Restored new','qa-article-end-archive-new','13535000-0000-4000-8000-000000000011')<>'qa-article-end-archive-new' then raise exception 'New archive restore failed';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.chapter_intro_articles a join public.projects p on p.id=a.project_id where p.slug='qa-article-end-archive-restored' and not coalesce(a.at_end,false) and a.credit_author_id='13535000-0000-4000-8000-000000000002' and a.hide_title and a.body='Original wording') then raise exception 'Old archive placement or authorship changed';end if;
 if not exists(select 1 from public.chapter_intro_articles a join public.projects p on p.id=a.project_id where p.slug='qa-article-end-archive-new' and a.at_end and a.credit_author_id='13535000-0000-4000-8000-000000000002' and a.hide_title and a.body='Original wording') then raise exception 'New archive placement or authorship changed';end if;
end $$;
-- Roll back post-migration writes, then remove only the exact pre-migration fixtures.
rollback;
begin;
update private.project_backup_controls set enabled=(select was_enabled from private.qa_article_end_archive) where singleton;
delete from public.projects where slug='qa-article-end-archive-old' and owner_id='13535000-0000-4000-8000-000000000001';
delete from auth.users where id in ('13535000-0000-4000-8000-000000000001','13535000-0000-4000-8000-000000000002');
drop table private.qa_article_end_archive;
commit;
