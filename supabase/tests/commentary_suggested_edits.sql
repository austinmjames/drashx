-- Suggested commentary edits stay pending until the note author accepts them.
begin;
insert into public.projects (slug, title, owner_id)
values ('suggestion-fixture', 'Suggestion fixture', '11111111-1111-4111-8111-111111111111');
insert into public.project_members (project_id, user_id, role, access_level)
select id, member_id, role, level from public.projects
cross join (values
  ('22222222-2222-4222-8222-222222222222'::uuid, 'editor', null::text),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'viewer', 'reply_only')
) as actors(member_id, role, level)
where slug = 'suggestion-fixture';

insert into public.commentaries (project_id, verse_id, author_id, sort_order, kind, title, body, body_doc)
select p.id, v.id, '22222222-2222-4222-8222-222222222222', 0, 'lemma', 'Saved note', 'Saved note',
  '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Saved note"}]}]}'::jsonb
from public.projects p
cross join public.verses v
where p.slug = 'suggestion-fixture' and v.osis_id = 'Gen.1.1';

select set_config('drashx.suggestion_note', c.id::text, true)
from public.commentaries c
join public.projects p on p.id = c.project_id
where p.slug = 'suggestion-fixture';

set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);

insert into public.commentary_suggested_edits (
  project_id, commentary_id, author_id, base_updated_at, proposed_body, proposed_document
)
select c.project_id, c.id, auth.uid(), c.updated_at, 'Suggested wording',
  '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Suggested wording"}]}]}'::jsonb
from public.commentaries c
where c.id = current_setting('drashx.suggestion_note')::bigint;

do $$
begin
  if not exists (
    select 1 from public.commentary_suggested_edits
    where commentary_id = current_setting('drashx.suggestion_note')::bigint
      and proposed_body = 'Suggested wording' and status = 'pending'
  ) then
    raise exception 'consultant could not suggest an edit';
  end if;
  if (select body from public.commentaries where id = current_setting('drashx.suggestion_note')::bigint) <> 'Saved note' then
    raise exception 'a suggestion changed the saved commentary';
  end if;
  begin
    update public.commentary_suggested_edits set status = 'accepted'
    where commentary_id = current_setting('drashx.suggestion_note')::bigint;
  exception when insufficient_privilege then null;
  end;
  if exists (
    select 1 from public.commentary_suggested_edits
    where commentary_id = current_setting('drashx.suggestion_note')::bigint and status = 'accepted'
  ) then
    raise exception 'consultant accepted their own suggestion';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
do $$
begin
  if exists (select 1 from public.commentary_suggested_edits) then
    raise exception 'non-member can see commentary suggestions';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
update public.commentaries
set body = 'Suggested wording',
    body_doc = '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Suggested wording"}]}]}'::jsonb
where id = current_setting('drashx.suggestion_note')::bigint;
update public.commentary_suggested_edits set status = 'accepted'
where commentary_id = current_setting('drashx.suggestion_note')::bigint and status = 'pending';

do $$
begin
  if (select body from public.commentaries where id = current_setting('drashx.suggestion_note')::bigint) <> 'Suggested wording' then
    raise exception 'author could not apply the suggested commentary';
  end if;
  if not exists (
    select 1 from public.commentary_suggested_edits
    where commentary_id = current_setting('drashx.suggestion_note')::bigint and status = 'accepted'
  ) then
    raise exception 'author could not accept the suggestion';
  end if;
end $$;

rollback;
