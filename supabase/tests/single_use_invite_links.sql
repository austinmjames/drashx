-- Single-use invite links use fictional accounts only.
begin;

insert into auth.users (id, email_confirmed_at) values
  ('41811111-1111-4111-8111-111111111111', now()),
  ('41822222-2222-4222-8222-222222222222', now()),
  ('41833333-3333-4333-8333-333333333333', now()),
  ('41844444-4444-4444-8444-444444444444', null)
on conflict (id) do update set email_confirmed_at = excluded.email_confirmed_at;

insert into public.projects (slug, title, owner_id)
values ('single-use-invite-fixture', 'Single use invite fixture', '41811111-1111-4111-8111-111111111111');

insert into public.legal_acceptances (user_id, slug, version)
select u.id, d.slug, d.version
from (
  values
    ('41822222-2222-4222-8222-222222222222'::uuid),
    ('41833333-3333-4333-8333-333333333333'::uuid),
    ('41844444-4444-4444-8444-444444444444'::uuid)
) as u(id)
cross join public.legal_documents d
where d.requires_acceptance
  and (d.slug, d.published_at) in (
    select latest.slug, max(latest.published_at)
    from public.legal_documents latest
    where latest.requires_acceptance
    group by latest.slug
  );

select set_config('request.jwt.claim.sub', '41811111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"email":"owner-418@example.com"}', true);
set local role authenticated;

select set_config(
  'drashx.link_token',
  public.create_project_invite_link(
    (select id from public.projects where slug = 'single-use-invite-fixture'),
    'viewer',
    'read_only',
    '{}'
  ),
  true
);

do $$
begin
  if current_setting('drashx.link_token') is null or char_length(current_setting('drashx.link_token')) < 32 then
    raise exception 'single-use link token was not returned';
  end if;
  if not exists (
    select 1 from public.project_invites
    where invite_kind = 'link'
      and token = current_setting('drashx.link_token')
      and email is null
  ) then
    raise exception 'owner could not read the pending single-use link';
  end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '41844444-4444-4444-8444-444444444444', true);
select set_config('request.jwt.claims', '{"email":"unconfirmed-418@example.com"}', true);
set local role authenticated;

do $$
begin
  perform public.accept_project_invite(current_setting('drashx.link_token'));
  raise exception 'unconfirmed account accepted a single-use link';
exception
  when others then
    if sqlerrm = 'unconfirmed account accepted a single-use link'
      or sqlerrm not like '%confirmed account required%' then
      raise;
    end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '41822222-2222-4222-8222-222222222222', true);
select set_config('request.jwt.claims', '{"email":"guest-418@example.com"}', true);
set local role authenticated;

select public.accept_project_invite(current_setting('drashx.link_token'));

do $$
begin
  if not exists (
    select 1 from public.project_members
    where user_id = '41822222-2222-4222-8222-222222222222'
      and role = 'viewer'
  ) then
    raise exception 'single-use link did not add the collaborator';
  end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '41833333-3333-4333-8333-333333333333', true);
select set_config('request.jwt.claims', '{"email":"second-418@example.com"}', true);
set local role authenticated;

do $$
begin
  perform public.accept_project_invite(current_setting('drashx.link_token'));
  raise exception 'second account reused a consumed single-use link';
exception
  when others then
    if sqlerrm = 'second account reused a consumed single-use link'
      or sqlerrm not like '%invite already accepted%' then
      raise;
    end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '41811111-1111-4111-8111-111111111111', true);
set local role authenticated;

do $$
begin
  if exists (
    select 1 from public.project_invites
    where invite_kind = 'link' and token is not null
  ) then
    raise exception 'consumed single-use token stayed readable';
  end if;
end $$;

select set_config(
  'drashx.member_token',
  public.create_project_invite_link(
    (select id from public.projects where slug = 'single-use-invite-fixture'),
    'editor',
    'full_editor',
    '{}'
  ),
  true
);

reset role;
select set_config('request.jwt.claim.sub', '41822222-2222-4222-8222-222222222222', true);
set local role authenticated;

do $$
begin
  perform public.accept_project_invite(current_setting('drashx.member_token'));
  raise exception 'existing member consumed a single-use link';
exception
  when others then
    if sqlerrm = 'existing member consumed a single-use link'
      or sqlerrm not like '%already a project member%' then
      raise;
    end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '41811111-1111-4111-8111-111111111111', true);
set local role authenticated;

do $$
begin
  if not exists (
    select 1 from public.project_invites
    where token = current_setting('drashx.member_token')
      and accepted_at is null
  ) then
    raise exception 'existing member acceptance consumed the link';
  end if;
end $$;

select public.revoke_project_invite_link(
  (select id from public.project_invites where token = current_setting('drashx.member_token'))
);

reset role;
select set_config('request.jwt.claim.sub', '41833333-3333-4333-8333-333333333333', true);
set local role authenticated;

do $$
begin
  perform public.accept_project_invite(current_setting('drashx.member_token'));
  raise exception 'revoked single-use link was accepted';
exception
  when others then
    if sqlerrm = 'revoked single-use link was accepted'
      or (sqlerrm not like '%invite not found%' and sqlerrm not like '%invite revoked%') then
      raise;
    end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '41822222-2222-4222-8222-222222222222', true);
set local role authenticated;

do $$
begin
  perform public.create_project_invite_link(
    (select id from public.projects where slug = 'single-use-invite-fixture'),
    'viewer',
    'read_only',
    '{}'
  );
  raise exception 'non-owner created a single-use link';
exception
  when others then
    if sqlerrm = 'non-owner created a single-use link'
      or sqlerrm not like '%not allowed%' then
      raise;
    end if;
end $$;

rollback;
