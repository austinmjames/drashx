-- Per-project review attention counts for the main project switcher.
-- A reply that is both unresolved and an unread mention counts once.
create function public.personal_review_project_counts()
returns table(project_slug text, attention bigint)
language sql stable security invoker set search_path = ''
as $$
  select p.slug, count(*)::bigint
  from private.personal_review_candidates(null) r
  join public.project_commentary_discussions d on d.id = r.reply_id
  join public.commentaries c on c.id = d.commentary_id
  join public.projects p on p.id = c.project_id
  where r.unresolved_on_mine or (r.mentioned and r.read_at is null)
  group by p.slug
$$;
revoke all on function public.personal_review_project_counts() from public, anon;
grant execute on function public.personal_review_project_counts() to authenticated;
