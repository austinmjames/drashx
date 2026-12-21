begin;

create table public.project_badges (
  project_id bigint primary key references public.projects(id) on delete cascade,
  shape text not null check (shape in ('folder', 'book', 'paper', 'shield', 'circle')),
  fill text not null check (fill in ('blue', 'violet', 'teal', 'gold', 'slate')),
  symbol text not null check (symbol in ('none', 'leaf', 'flame', 'scales', 'star', 'sparkle', 'letter')),
  ink text not null check (ink in ('navy', 'plum', 'forest', 'umber', 'charcoal')),
  letter text,
  constraint project_badge_single_letter check (
    (symbol = 'letter' and letter is not null and char_length(letter) = 1 and letter ~ '^[[:alnum:]]$')
    or (symbol <> 'letter' and letter is null)
  )
);

alter table public.project_badges enable row level security;
revoke all on public.project_badges from public, anon, authenticated;
grant select, insert, update, delete on public.project_badges to authenticated;

create policy project_badges_member_read on public.project_badges
  for select to authenticated using ((select private.can_read(project_id)));
create policy project_badges_owner_create on public.project_badges
  for insert to authenticated with check ((select private.is_owner(project_id)));
create policy project_badges_owner_update on public.project_badges
  for update to authenticated using ((select private.is_owner(project_id)))
  with check ((select private.is_owner(project_id)));
create policy project_badges_owner_reset on public.project_badges
  for delete to authenticated using ((select private.is_owner(project_id)));

commit;
