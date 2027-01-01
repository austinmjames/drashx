-- Disposable native QA only: emulate hosted grants missing from the auth stub.
grant execute on function public.save_my_text_ranking(bigint,text,text,text[],bigint) to service_role;
grant all on sequence public.reader_text_rankings_id_seq to anon,authenticated;
