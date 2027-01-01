-- Disposable pre-migration archive, signed by the actual old archive exporter.
begin;
create table private.qa_article_end_archive(archive text, was_enabled boolean not null);
insert into private.qa_article_end_archive(was_enabled) select enabled from private.project_backup_controls where singleton;
insert into auth.users(id) values('13535000-0000-4000-8000-000000000001'),('13535000-0000-4000-8000-000000000002');
insert into public.legal_acceptances(user_id,slug,version)
 select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d where u.id::text like '13535000-%';
insert into public.projects(slug,title,owner_id) values('qa-article-end-archive-old','Article archive source','13535000-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role)
 select id,'13535000-0000-4000-8000-000000000002','editor' from public.projects where slug='qa-article-end-archive-old';
select set_config('request.jwt.claim.sub','13535000-0000-4000-8000-000000000002',true);
insert into public.chapter_intro_articles(project_id,scope,title,body,position,hide_title)
 select id,'project','Old article','Original wording',0,true from public.projects where slug='qa-article-end-archive-old';
update private.project_backup_controls set enabled=true where singleton;
select set_config('request.jwt.claim.sub','13535000-0000-4000-8000-000000000001',true);
select set_config('dx.qa.article.old_project',(select id::text from public.projects where slug='qa-article-end-archive-old'),true);
set local role authenticated;
select set_config('dx.qa.article.old_archive',public.download_project_backup(current_setting('dx.qa.article.old_project')::bigint),true);
reset role;
update private.qa_article_end_archive set archive=current_setting('dx.qa.article.old_archive');
do $$ begin
 if (select archive::jsonb#>'{payload,rows,chapter_intro_articles,0}' ? 'at_end' from private.qa_article_end_archive) then raise exception 'Not a pre-migration archive';end if;
end $$;
commit;
