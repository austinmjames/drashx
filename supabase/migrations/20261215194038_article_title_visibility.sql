-- Keep a searchable title independently of its visibility in PDFs.
alter table public.chapter_intro_articles
  add column hide_title boolean not null default false;

-- Anything created under the previous optional-title policy keeps its body,
-- notes and ID. A fallback label makes it editable and searchable without
-- adding a new heading to printed copies.
update public.chapter_intro_articles
set title = 'Untitled article', hide_title = true
where title is null or title !~ '[^[:space:]]';

alter table public.chapter_intro_articles
  alter column title set not null,
  add constraint chapter_intro_articles_title_required check (title ~ '[^[:space:]]');

-- Preserve the existing project-scoped RLS policies and column restrictions.
grant insert(hide_title), update(hide_title) on public.chapter_intro_articles to authenticated;
