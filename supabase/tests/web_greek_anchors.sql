do $$
declare moved integer;
begin
 select count(*) into moved from (values('Matt.23.12','Matt.23.12'),('Matt.23.13','Matt.23.14'),('Matt.23.14','Matt.23.13'),('Phil.1.15','Phil.1.15'),('Phil.1.16','Phil.1.17'),('Phil.1.17','Phil.1.16')) m(osis,source)
  join anchor_was a on a.osis=m.source join public.verses v on v.osis_id=m.osis join public.verse_translations t on t.verse_id=v.id join public.translations e on e.id=t.translation_id and e.slug='web' where t.body=a.body;
 if moved is distinct from 6 then raise exception 'WEB verses are not beside their Greek: %',moved; end if;
 if (select body from public.project_verse_translations x join public.projects p on p.id=x.project_id join public.verses v on v.id=x.verse_id where p.slug='web-anchors' and v.osis_id='Phil.1.16') is distinct from 'My own wording' then raise exception 'Project wording moved'; end if;
end $$;
rollback;
