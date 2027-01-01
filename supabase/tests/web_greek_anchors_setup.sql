-- #136: run as setup, the migration twice, then web_greek_anchors.sql. That last file rolls everything back.
begin;
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order)
select w.id,'philippians','Philippians','Phil','Phil',911 from public.works w where w.slug='nt' and not exists(select 1 from public.books where osis_code='Phil');
insert into public.chapters(book_id,number) select id,case osis_code when 'Matt' then 23 else 1 end from public.books where osis_code in ('Matt','Phil') on conflict do nothing;
create temp table anchor_was(osis text,chapter integer,n integer,omitted boolean,body text) on commit drop;
insert into anchor_was values
 ('Matt.23.12',23,12,false,'Whoever exalts himself will be humbled, and whoever humbles himself will be exalted.'),
 ('Matt.23.13',23,13,false,'“Woe to you, scribes and Pharisees, hypocrites! For you devour widows’ houses, and as a pretense you make long prayers. Therefore you will receive greater condemnation.'),
 ('Matt.23.14',23,14,true,'“But woe to you, scribes and Pharisees, hypocrites! Because you shut up the Kingdom of Heaven against men; for you don’t enter in yourselves, neither do you allow those who are entering in to enter.'),
 ('Phil.1.15',1,15,false,'Some indeed preach Christ even out of envy and strife, and some also out of good will.'),
 ('Phil.1.16',1,16,false,'The former insincerely preach Christ from selfish ambition, thinking that they add affliction to my chains;'),
 ('Phil.1.17',1,17,false,'but the latter out of love, knowing that I am appointed for the defense of the Good News.');
insert into public.verses(chapter_id,number,osis_id,original_text,omitted_in_base)
select c.id,a.n,a.osis,case when a.omitted then '' else 'synthetic original' end,a.omitted from anchor_was a join public.books b on b.osis_code=split_part(a.osis,'.',1) join public.chapters c on c.book_id=b.id and c.number=a.chapter on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body)
select v.id,t.id,a.body from anchor_was a join public.verses v on v.osis_id=a.osis cross join public.translations t where t.slug='web'
on conflict(verse_id,translation_id) do update set body=excluded.body;
insert into public.projects(slug,title,owner_id) values('web-anchors','Synthetic anchors','11111111-1111-4111-8111-111111111111');
insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,is_edited)
select p.id,v.id,'My own wording',t.id,true from public.projects p,public.verses v,public.translations t where p.slug='web-anchors' and v.osis_id='Phil.1.16' and t.slug='web';
