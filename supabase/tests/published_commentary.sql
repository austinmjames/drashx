-- Public commentary pages expose only an owner-published snapshot.
begin;
insert into public.projects (slug, title, owner_id)
values ('published-commentary', 'Published commentary', '11111111-1111-4111-8111-111111111111');
insert into public.project_members (project_id, user_id, role)
select id, '22222222-2222-4222-8222-222222222222', 'editor'
from public.projects where slug = 'published-commentary';
insert into public.commentaries (project_id, verse_id, author_id, sort_order, kind, title, body)
select p.id, v.id, '11111111-1111-4111-8111-111111111111', 0, 'lemma', 'Light', 'The first word is light.'
from public.projects p, public.verses v
where p.slug = 'published-commentary' and v.osis_id = 'Gen.1.1';
insert into public.legal_acceptances (user_id, slug, version)
select '11111111-1111-4111-8111-111111111111', d.slug, d.version
from public.legal_documents d
where d.requires_acceptance
  and (d.slug, d.published_at) in (
    select latest.slug, max(latest.published_at)
    from public.legal_documents latest
    where latest.requires_acceptance
    group by latest.slug
  )
on conflict do nothing;

select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
set local role authenticated;

do $$
declare
  pid bigint;
  note_id bigint;
  page_slug text;
  payload jsonb;
begin
  select id into pid from public.projects where slug = 'published-commentary';
  select id into note_id from public.commentaries where project_id = pid;
  page_slug := public.publish_commentary_page(pid, 'commentary', note_id, 'genesis', 1);
  if page_slug is distinct from 'note-' || note_id::text then
    raise exception 'published slug was not stable';
  end if;
  payload := public.read_published_commentary('published-commentary', 'genesis', 1, page_slug);
  if payload is null or payload->>'body' <> 'The first word is light.' or payload ? 'replies' then
    raise exception 'public commentary read leaked or missed the note';
  end if;
  if public.list_published_commentary_for_chapter('genesis', 1) = '[]'::jsonb then
    raise exception 'published chapter list was empty';
  end if;
  perform public.unpublish_commentary_page(pid, 'commentary', note_id);
  if public.read_published_commentary('published-commentary', 'genesis', 1, page_slug) is not null then
    raise exception 'unpublished commentary remained public';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$
declare pid bigint;
declare note_id bigint;
begin
  select id into pid from public.projects where slug = 'published-commentary';
  select id into note_id from public.commentaries where project_id = pid;
  begin
    perform public.publish_commentary_page(pid, 'commentary', note_id, 'genesis', 1);
    raise exception 'editor published commentary';
  exception
    when insufficient_privilege then null;
  end;
end $$;

reset role;
set role anon;
do $$
begin
  begin
    perform 1 from public.published_commentary;
    raise exception 'anonymous client read the publication table';
  exception
    when insufficient_privilege then null;
  end;
  if public.list_published_commentary_for_chapter('genesis', 1) <> '[]'::jsonb then
    raise exception 'unpublished chapter list was not empty';
  end if;
end $$;
rollback;
