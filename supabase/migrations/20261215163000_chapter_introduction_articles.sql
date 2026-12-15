-- Introductions are project-private articles. Preserve the legacy source for rollback.
create table public.chapter_intro_articles (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects(id) on delete cascade,
  chapter_id bigint not null references public.chapters(id) on delete restrict,
  title text check (title is null or char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  body_doc jsonb check (body_doc is null or (body_doc->>'type' = 'doc' and jsonb_typeof(body_doc->'content') = 'array') is true),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chapter_intro_articles_chapter on public.chapter_intro_articles(project_id, chapter_id, id);
create trigger chapter_intro_articles_touch before update on public.chapter_intro_articles
for each row execute function private.touch_updated_at();

insert into public.chapter_intro_articles (project_id, chapter_id, body, body_doc, created_at, updated_at)
select project_id, chapter_id, body, body_doc, updated_at, updated_at from public.chapter_introductions order by project_id, chapter_id;

create table public.chapter_intro_notes (
  id bigint generated always as identity primary key,
  article_id bigint not null references public.chapter_intro_articles(id) on delete cascade,
  parent_id bigint,
  author_id uuid references auth.users(id) on delete set null default auth.uid(),
  quote text check (quote is null or (parent_id is null and char_length(btrim(quote)) between 1 and 400)),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  unique(article_id,id),
  foreign key(article_id,parent_id) references public.chapter_intro_notes(article_id,id) on delete cascade
);
create index chapter_intro_notes_thread on public.chapter_intro_notes(article_id,parent_id,id);

alter table public.chapter_intro_articles enable row level security;
alter table public.chapter_intro_notes enable row level security;
revoke all on public.chapter_intro_articles,public.chapter_intro_notes from public,anon,authenticated;
grant select, delete on public.chapter_intro_articles to authenticated;
grant insert(project_id,chapter_id,title,body,body_doc),update(title,body,body_doc) on public.chapter_intro_articles to authenticated;
grant select on public.chapter_intro_notes to authenticated;
grant insert(article_id,parent_id,quote,body) on public.chapter_intro_notes to authenticated;
grant usage on sequence public.chapter_intro_articles_id_seq,public.chapter_intro_notes_id_seq to authenticated;
create policy chapter_intro_articles_read on public.chapter_intro_articles for select to authenticated using(private.can_read(project_id));
create policy chapter_intro_articles_add on public.chapter_intro_articles for insert to authenticated with check(private.can_edit(project_id));
create policy chapter_intro_articles_change on public.chapter_intro_articles for update to authenticated using(private.can_edit(project_id)) with check(private.can_edit(project_id));
create policy chapter_intro_articles_remove on public.chapter_intro_articles for delete to authenticated using(private.can_edit(project_id));
create policy chapter_intro_notes_read on public.chapter_intro_notes for select to authenticated using(
 exists(select 1 from public.chapter_intro_articles a where a.id=article_id and private.can_read(a.project_id))
);
create policy chapter_intro_notes_add on public.chapter_intro_notes for insert to authenticated with check(
 author_id=auth.uid() and exists(select 1 from public.chapter_intro_articles a where a.id=article_id and private.can_read(a.project_id))
);
