-- #701: remove the older notification lists. The app has read my_notifications and open_my_notification only since
-- 20261226020000. No table or row is touched, and nothing cascades: a function still in use stops this migration.
begin;
drop function public.open_personal_review_reply(bigint);
drop function public.open_project_review_reply(bigint,bigint);
drop function public.open_review_activity(text,bigint,bigint);
drop function public.open_review_branch_reply(text,text,bigint,uuid,text,bigint);
drop function public.open_review_filtered_reply(text,text,bigint,uuid,text,bigint);
drop function public.personal_review_page(text,bigint,timestamptz,bigint,integer);
drop function public.personal_review_summary(bigint);
drop function public.review_activity_page(text,bigint,timestamptz,text,bigint,integer);
drop function public.review_activity_summary(bigint);
drop function public.review_branch_filtered_authors(text,bigint);
drop function public.review_branch_filtered_page(text,text,bigint,uuid,timestamptz,text,bigint,integer);
drop function public.review_branch_summary(bigint);
drop function public.review_filter_capability();
drop function public.review_filtered_authors(text,bigint);
drop function public.review_filtered_page(text,text,bigint,uuid,timestamptz,text,bigint,integer);
-- Helpers only the functions above called.
drop function private.personal_review_rows(bigint);
drop function private.review_branch_filtered(text,text,bigint,uuid);
drop function private.review_filtered_candidates(text,text,bigint,uuid);
commit;
