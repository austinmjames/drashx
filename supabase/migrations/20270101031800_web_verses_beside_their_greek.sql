-- #136: the World English Bible follows another order than SBLGNT at Matthew 23:13-14 and Philippians 1:16-17.
-- Put each English verse beside the Greek it translates. Wording, verse ids, commentary, links, footnotes and
-- project translations stay as they are. Running it again changes nothing; wording it does not know stops it.
do $$
declare known record; n integer; swapped integer:=0;
begin
 for known in select * from (values
  ('Matt.23.13','“Woe to you, scribes and Pharisees, hypocrites! For you devour widows’ houses, and as a pretense you make long prayers. Therefore you will receive greater condemnation.',
   '“But woe to you, scribes and Pharisees, hypocrites! Because you shut up the Kingdom of Heaven against men; for you don’t enter in yourselves, neither do you allow those who are entering in to enter.'),
  ('Matt.23.14','“But woe to you, scribes and Pharisees, hypocrites! Because you shut up the Kingdom of Heaven against men; for you don’t enter in yourselves, neither do you allow those who are entering in to enter.',
   '“Woe to you, scribes and Pharisees, hypocrites! For you devour widows’ houses, and as a pretense you make long prayers. Therefore you will receive greater condemnation.'),
  ('Phil.1.16','The former insincerely preach Christ from selfish ambition, thinking that they add affliction to my chains;',
   'but the latter out of love, knowing that I am appointed for the defense of the Good News.'),
  ('Phil.1.17','but the latter out of love, knowing that I am appointed for the defense of the Good News.',
   'The former insincerely preach Christ from selfish ambition, thinking that they add affliction to my chains;')
 ) as r(osis,was,now_) loop
  select count(*) into n from public.verse_translations t join public.verses v on v.id=t.verse_id join public.translations e on e.id=t.translation_id
   where e.slug='web' and v.osis_id=known.osis and t.body<>known.was and t.body<>known.now_;
  if n>0 then raise exception 'Unexpected WEB wording at %',known.osis; end if;
  update public.verse_translations t set body=known.now_ from public.verses v,public.translations e
   where v.id=t.verse_id and e.id=t.translation_id and e.slug='web' and v.osis_id=known.osis and t.body=known.was;
  get diagnostics n=row_count; swapped:=swapped+n;
 end loop;
 if swapped not in (0,4) then raise exception 'Expected to move four WEB verses, moved %',swapped; end if;
end $$;
