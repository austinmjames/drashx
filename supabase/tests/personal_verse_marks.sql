-- Personal marks stay private to the signed-in reader.
begin;
insert into public.personal_verse_marks (user_id, verse_id, kind)
select '22222222-2222-4222-8222-222222222222', id, 'bookmark'
from public.verses where osis_id = 'Gen.1.1';

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
insert into public.personal_verse_marks (user_id, verse_id, kind)
select auth.uid(), id, 'highlight' from public.verses where osis_id = 'Gen.1.1';

do $$
begin
  if (select count(*) from public.personal_verse_marks where kind in ('bookmark', 'highlight')) <> 2 then
    raise exception 'reader could not save personal marks';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
do $$
begin
  if exists (select 1 from public.personal_verse_marks) then
    raise exception 'another reader can see personal marks';
  end if;
  begin
    insert into public.personal_verse_marks (user_id, verse_id, kind)
    select '22222222-2222-4222-8222-222222222222', id, 'bookmark'
    from public.verses where osis_id = 'Gen.1.2';
    raise exception 'reader saved a mark for someone else';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
delete from public.personal_verse_marks where kind = 'highlight';
do $$
begin
  if exists (select 1 from public.personal_verse_marks where kind = 'highlight') then
    raise exception 'reader could not remove a highlight';
  end if;
end $$;
rollback;
