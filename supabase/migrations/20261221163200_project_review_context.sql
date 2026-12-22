begin;
-- Return counts only for authorized candidates. Omit empty projects; the
-- authorized client directory supplies their zero badges without querying N times.
create function public.personal_review_project_attention()
returns table(project_id bigint, attention bigint)
language sql stable security invoker set search_path=''
as $$
 select c.project_id,count(*) filter(where r.unresolved_on_mine or (r.mentioned and r.read_at is null))
 from private.personal_review_candidates(null) r
 join public.project_commentary_discussions d on d.id=r.reply_id
 join public.commentaries c on c.id=d.commentary_id
 where auth.uid() is not null and private.can_read(c.project_id)
 group by c.project_id
$$;
revoke all on function public.personal_review_project_attention() from public,anon;
grant execute on function public.personal_review_project_attention() to authenticated;

-- Scope before the read receipt, not after: a tampered request can neither
-- navigate nor mark a reply in another project read.
create function public.open_project_review_reply(p_reply bigint,p_project bigint)
returns table(reply_id bigint,project_slug text,book_slug text,chapter_number integer,verse_number integer,commentary_id bigint)
language plpgsql security invoker set search_path=''
as $$ declare target record; begin
 if p_project is null then return; end if;
 select r.reply_id,r.project_slug,r.book_slug,r.chapter_number,r.verse_number,r.commentary_id into target
 from private.personal_review_rows(p_project) r where r.reply_id=p_reply;
 if not found then return; end if;
 if not public.mark_review_reply_read(p_reply) then return; end if;
 return query select target.reply_id,target.project_slug,target.book_slug,target.chapter_number,target.verse_number,target.commentary_id;
end $$;
revoke all on function public.open_project_review_reply(bigint,bigint) from public,anon;
grant execute on function public.open_project_review_reply(bigint,bigint) to authenticated;
commit;
