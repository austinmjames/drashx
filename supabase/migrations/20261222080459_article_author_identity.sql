-- Preserve actual article creator for author consent. Never guess legacy authors.
begin;
alter table public.chapter_intro_articles add column credit_author_id uuid references auth.users(id) on delete set null;
create function private.assign_article_credit_author() returns trigger
language plpgsql set search_path='' as $$
begin
 if auth.uid() is not null then new.credit_author_id:=auth.uid();end if;
 return new;
end $$;
revoke all on function private.assign_article_credit_author() from public,anon,authenticated,service_role;
grant execute on function private.assign_article_credit_author() to authenticated;
create trigger assign_article_credit_author before insert on public.chapter_intro_articles for each row execute function private.assign_article_credit_author();
create index chapter_intro_articles_credit_author on public.chapter_intro_articles(project_id,credit_author_id);
commit;
