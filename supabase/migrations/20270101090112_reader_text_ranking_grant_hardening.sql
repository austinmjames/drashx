-- GH #60: hosted Supabase's default grants include service_role on public
-- functions and anon/authenticated on public sequences. The original ranking
-- migration predated this explicit cleanup; align existing databases with the
-- reviewed authenticated-only interface without altering any data or function.
revoke execute on function public.save_my_text_ranking(bigint,text,text,text[],bigint) from public,anon,service_role;
revoke all on sequence public.reader_text_rankings_id_seq from public,anon,authenticated;
grant execute on function public.save_my_text_ranking(bigint,text,text,text[],bigint) to authenticated;
