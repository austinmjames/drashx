-- All current Quran translation records are licensed as read-only; protect
-- direct writes, legacy RPCs, bulk manuscript import and replace, not just UI.
create function private.guard_quran_scripture_translation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.verses v join public.chapters c on c.id=v.chapter_id
 join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
 where v.id=new.verse_id and w.slug='quran') then
  raise exception 'The current Quran reference translation is read-only' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_quran_scripture_translation() from public,anon,authenticated,service_role;
create trigger quran_project_translation_readonly before insert or update on public.project_verse_translations
 for each row execute function private.guard_quran_scripture_translation();
create trigger quran_project_translation_footnotes_readonly before insert or update on public.project_verse_translation_footnotes
 for each row execute function private.guard_quran_scripture_translation();
