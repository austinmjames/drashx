-- #724, #695: project timelines may point to approved events of the research timeline, as well as the first fourteen.
-- The registry holds exactly the events approved for the timeline. A new batch adds its ids in its own migration;
-- `scripts/verify-research-events.ts` fails when the two differ. No stored timeline changes.
begin;
create table private.timeline_event_registry(id text primary key check(id ~ '^event:[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id)<=100));
alter table private.timeline_event_registry enable row level security;
revoke all on private.timeline_event_registry from public,anon,authenticated,service_role;
insert into private.timeline_event_registry(id) values
 ('event:abbasid-caliphate'),('event:abinadi-killed'),('event:abram-leaves-haran'),('event:acacian-schism'),('event:academy-at-sura'),('event:academy-at-yavneh'),('event:act-of-supremacy'),('event:agrippa-rules-judea'),
 ('event:alexander-in-judea'),('event:alma-at-the-waters-of-mormon'),('event:antiochus-becomes-king'),('event:arian-controversy'),('event:augsburg-confession'),('event:augustine-baptized'),('event:augustine-confessions'),
 ('event:augustine-of-canterbury'),('event:ayn-jalut'),('event:badr'),('event:baghdad-founded'),('event:baptism-of-jesus'),('event:baptism-of-vladimir'),('event:bar-kokhba-revolt'),('event:basra-and-kufa-founded'),
 ('event:battle-of-nahrawan'),('event:battle-of-qadisiyya'),('event:battle-of-siffin'),('event:battle-of-the-camel'),('event:battle-of-tours'),('event:battle-of-yarmuk'),('event:battle-of-zallaqa'),('event:becket-killed'),
 ('event:ben-sira'),('event:bernard-at-clairvaux'),('event:birth-of-abraham'),('event:birth-of-arpachshad'),('event:birth-of-eber'),('event:birth-of-enoch'),('event:birth-of-enosh'),('event:birth-of-esau-and-jacob'),
 ('event:birth-of-isaac'),('event:birth-of-ishmael'),('event:birth-of-jared'),('event:birth-of-jesus'),('event:birth-of-kenan'),('event:birth-of-lamech'),('event:birth-of-mahalalel'),('event:birth-of-methuselah'),
 ('event:birth-of-muhammad'),('event:birth-of-nahor'),('event:birth-of-noah'),('event:birth-of-peleg'),('event:birth-of-reu'),('event:birth-of-serug'),('event:birth-of-seth'),('event:birth-of-shelah'),('event:birth-of-terah'),
 ('event:book-of-common-prayer'),('event:book-of-mormon-published'),('event:brigham-young-leads'),('event:bukhari'),('event:bulgaria-baptized'),('event:buyids-in-baghdad'),('event:cairo-founded'),('event:caliphate-of-cordoba'),
 ('event:calvin-institutes'),('event:canossa'),('event:charlemagne-crowned'),('event:church-organized'),('event:citeaux'),('event:concordat-of-worms'),('event:conquest-of-egypt'),('event:constantinople-founded'),
 ('event:conversion-of-paul'),('event:council-in-heaven'),('event:council-of-carthage-canon'),('event:council-of-chalcedon'),('event:council-of-clermont'),('event:council-of-constance'),('event:council-of-constantinople'),
 ('event:council-of-ephesus'),('event:council-of-florence'),('event:council-of-jerusalem'),('event:council-of-nicaea'),('event:council-of-trent'),('event:counsel-with-the-torah'),('event:covenant-of-circumcision'),('event:creation'),
 ('event:crucifixion-of-jesus'),('event:crusaders-take-jerusalem'),('event:cumorah-battle'),('event:cyprian-council-of-carthage'),('event:cyril-and-methodius'),('event:daily-prayers-fixed'),('event:david-becomes-king'),
 ('event:death-of-abd-al-qadir'),('event:death-of-abraham'),('event:death-of-abu-hanifa'),('event:death-of-adam'),('event:death-of-agrippa'),('event:death-of-ali'),('event:death-of-anthony'),('event:death-of-aquinas'),
 ('event:death-of-athanasius'),('event:death-of-boniface'),('event:death-of-brigham-young'),('event:death-of-clare'),('event:death-of-columbanus'),('event:death-of-francis'),('event:death-of-ghazali'),('event:death-of-hildegard'),
 ('event:death-of-ibn-arabi'),('event:death-of-ibn-khaldun'),('event:death-of-ibn-rushd'),('event:death-of-ibn-sina'),('event:death-of-ibn-taymiyya'),('event:death-of-isaac'),('event:death-of-jacob'),('event:death-of-jafar-al-sadiq'),
 ('event:death-of-jerome'),('event:death-of-john'),('event:death-of-judah-maccabee'),('event:death-of-khadija'),('event:death-of-malik'),('event:death-of-methuselah'),('event:death-of-muhammad'),('event:death-of-noah'),
 ('event:death-of-rumi'),('event:death-of-sarah'),('event:death-of-umar'),('event:death-of-uthman'),('event:death-of-zwingli'),('event:decian-persecution'),('event:diet-of-worms'),('event:doctrine-and-covenants-accepted'),
 ('event:dominicans-confirmed'),('event:east-west-schism'),('event:edict-of-galerius'),('event:edict-of-milan'),('event:edict-of-nantes'),('event:enoch-taken'),('event:envoy-to-china'),('event:erasmus-greek-testament'),
 ('event:expelled-from-jackson-county'),('event:ezra-returns'),('event:fall-of-acre'),('event:fall-of-baghdad'),('event:fall-of-betar'),('event:fall-of-granada'),('event:fall-of-masada'),('event:fall-of-munster'),
 ('event:fatimid-caliphate'),('event:first-anabaptists'),('event:first-revelation'),('event:first-temple-destroyed'),('event:first-vision'),('event:flight-to-abyssinia'),('event:fourth-lateran-council'),('event:francis-hears-the-call'),
 ('event:gedaliah-appointed'),('event:ghazan-becomes-muslim'),('event:great-persecution'),('event:great-western-schism'),('event:gregory-the-great'),('event:gutenberg-bible'),('event:haggai-and-zechariah'),('event:handcart-companies'),
 ('event:hanukkah'),('event:harun-al-rashid'),('event:hauns-mill'),('event:hawaii-temple'),('event:heathen-worship-banned'),('event:helaman-young-warriors'),('event:herod-named-king'),('event:herod-rebuilds-the-temple'),('event:hijra'),
 ('event:hillel-and-shammai'),('event:holy-sepulchre'),('event:house-of-wisdom'),('event:ibn-ishaq'),('event:iceland-becomes-christian'),('event:icons-restored'),('event:isaac-marries-rebekah'),('event:islam-banned-in-spain'),
 ('event:islam-reaches-spain'),('event:israel-crosses-the-jordan'),('event:jacob-goes-to-egypt'),('event:james-brother-of-jesus-killed'),('event:james-son-of-zebedee-killed'),('event:jan-hus-burned'),('event:jaredite-records-found'),
 ('event:jehoiachin-exiled'),('event:jehoiachin-released'),('event:jenne-founded'),('event:jerusalem-surrenders-to-umar'),('event:jesuits-approved'),('event:jesus-visits-the-nephites'),('event:joan-of-arc'),('event:john-hyrcanus'),
 ('event:joseph-smith-birth'),('event:joseph-smith-death'),('event:josephus-antiquities'),('event:josephus-surrenders'),('event:josiah-killed'),('event:judea-becomes-a-province'),('event:julian-of-norwich'),('event:julian-the-apostate'),
 ('event:justin-describes-worship'),('event:karbala'),('event:king-benjamin-speaks'),('event:kingdom-divides'),('event:kirtland-temple'),('event:lehi-leaves-jerusalem'),('event:lehi-reaches-the-promised-land'),('event:leo-bans-images'),
 ('event:leo-meets-attila'),('event:letter-to-the-romans'),('event:luther-bible'),('event:luther-new-testament'),('event:manifesto-on-plural-marriage'),('event:marburg-colloquy'),('event:marcion-in-rome'),('event:martyrs-of-lyons'),
 ('event:milvian-bridge'),('event:mishnah-compiled'),('event:mission-to-england'),('event:mongols-turn-west'),('event:monte-cassino'),('event:moriscos-expelled'),('event:moroni-seals-the-record'),('event:mosque-of-cordoba'),
 ('event:mountain-meadows'),('event:mughal-empire'),('event:muslim-rule-in-sind'),('event:muslims-on-sumatra'),('event:name-protestant'),('event:nauvoo-exodus'),('event:nauvoo-founded'),('event:nehardea-destroyed'),
 ('event:nehemiah-returns'),('event:nephi-builds-a-ship'),('event:nephi-gives-jacob-the-records'),('event:nephites-and-lamanites-divide-again'),('event:nephites-share-all-things'),('event:nero-persecutes-christians'),
 ('event:netherlands-iconoclasm'),('event:nicene-faith-made-law'),('event:night-journey'),('event:ninety-five-theses'),('event:notre-dame-begun'),('event:orson-hyde-on-the-mount-of-olives'),('event:ottomans-rule-arab-lands'),
 ('event:ottomans-take-constantinople'),('event:papacy-at-avignon'),('event:papal-inquisition'),('event:paul-in-corinth'),('event:paul-of-samosata-deposed'),('event:paul-reaches-rome'),('event:peace-of-augsburg'),
 ('event:pearl-of-great-price'),('event:peasants-war'),('event:pentecost'),('event:philo-in-rome'),('event:photius-against-rome'),('event:plates-received'),('event:plural-marriage-revelation'),('event:polycarp-killed'),
 ('event:pompey-takes-jerusalem'),('event:premortal-life'),('event:priesthood-restored'),('event:ptolemy-takes-jerusalem'),('event:quran-collected'),('event:rabbi-akiva'),('event:reign-of-the-judges'),('event:relief-society'),
 ('event:reorganized-church'),('event:resurrection-of-jesus'),('event:return-under-zerubbabel'),('event:revolt-against-rome'),('event:revolt-under-trajan'),('event:rhineland-massacres'),('event:sack-of-constantinople'),
 ('event:sack-of-rome'),('event:safavid-persia'),('event:sages-at-usha'),('event:saint-bartholomews-day'),('event:saladin-in-egypt'),('event:saladin-takes-jerusalem'),('event:salt-lake-temple'),('event:salt-lake-valley'),
 ('event:samuel-the-lamanite'),('event:savonarola-executed'),('event:schools-for-children'),('event:scroll-found-in-the-temple'),('event:second-council-of-constantinople'),('event:second-council-of-nicaea'),('event:second-crusade'),
 ('event:second-temple-built'),('event:second-temple-dedicated'),('event:second-temple-destroyed'),('event:see-of-hamburg'),('event:seljuqs-in-baghdad'),('event:servetus-burned'),('event:seven-things-before-the-world'),
 ('event:severus-forbids-conversion'),('event:ships-of-hagoth'),('event:signs-of-jesus-birth'),('event:simon-made-ruler'),('event:simon-the-just'),('event:solomon-becomes-king'),('event:solomon-begins-the-temple'),
 ('event:solomon-finishes-the-temple'),('event:spanish-inquisition'),('event:stephen-killed'),('event:stephen-of-hungary'),('event:submission-of-mecca'),('event:synod-of-whitby'),('event:tabari'),('event:tabernacle-raised'),
 ('event:templars-abolished'),('event:temple-desecrated'),('event:the-exodus'),('event:the-flood'),('event:the-hidden-imam'),('event:theodore-of-tarsus'),('event:third-council-of-constantinople'),('event:thirty-nine-articles'),
 ('event:three-witnesses'),('event:title-of-liberty'),('event:torah-at-sinai'),('event:tyndale-new-testament'),('event:uhud'),('event:umar-ii'),('event:umayyad-caliphate'),('event:umayyads-in-spain'),('event:unam-sanctam'),
 ('event:utah-statehood'),('event:utah-war'),('event:uthman-quran'),('event:visigoths-become-catholic'),('event:waldo-of-lyons'),('event:wycliffe-bible'),('event:xavier-in-goa'),('event:year-of-the-elephant'),('event:zeniff-returns');
create or replace function private.valid_project_timeline_events(p_events jsonb) returns boolean language plpgsql stable set search_path='' as $$
declare e jsonb; ids text[]:='{}'; start_year integer; end_year integer; hebrew_year integer;
begin
 if p_events is null or jsonb_typeof(p_events)<>'array' or octet_length(p_events::text)>180000 then return false; end if;
 if jsonb_array_length(p_events)>100 then return false; end if;
 for e in select value from jsonb_array_elements(p_events) loop
  if jsonb_typeof(e)<>'object' or not(e ?& array['id','title','group','opinion','startYear','endYear','hebrewYear','approximate','note','catalogId']) or (e-array['id','title','group','opinion','startYear','endYear','hebrewYear','approximate','note','catalogId'])<>'{}'::jsonb then return false; end if;
  if jsonb_typeof(e->'id')<>'string' or (e->>'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or (e->>'id')=any(ids) then return false; end if;
  ids:=array_append(ids,e->>'id');
  if jsonb_typeof(e->'title')<>'string' or char_length(btrim(e->>'title')) not between 1 and 120 or jsonb_typeof(e->'group')<>'string' or char_length(e->>'group')>120 or jsonb_typeof(e->'opinion')<>'string' or char_length(e->>'opinion')>120 or jsonb_typeof(e->'note')<>'string' or char_length(e->>'note')>800 or jsonb_typeof(e->'approximate')<>'boolean' then return false; end if;
  if jsonb_typeof(e->'catalogId') not in ('string','null') or (e->>'catalogId' is not null and (e->>'catalogId') not in ('timeline:qarqar','timeline:samaria','timeline:lachish','timeline:jerusalem-first-temple','timeline:cyrus-babylon','timeline:herod','timeline:titus','narrative:0','narrative:1','narrative:2','narrative:3','narrative:4','narrative:5','narrative:6') and not exists(select 1 from private.timeline_event_registry r where r.id=e->>'catalogId')) then return false; end if;
  if jsonb_typeof(e->'startYear') not in ('number','null') or jsonb_typeof(e->'endYear') not in ('number','null') or jsonb_typeof(e->'hebrewYear') not in ('number','null') then return false; end if;
  if coalesce(e->>'startYear','0') !~ '^-?[0-9]{1,5}$' or coalesce(e->>'endYear','0') !~ '^-?[0-9]{1,5}$' or coalesce(e->>'hebrewYear','0') !~ '^[0-9]{1,5}$' then return false; end if;
  start_year:=(e->>'startYear')::integer; end_year:=(e->>'endYear')::integer; hebrew_year:=(e->>'hebrewYear')::integer;
  if (start_year is null)<>(end_year is null) or start_year=0 or end_year=0 or start_year<-10000 or end_year>10000 or start_year>end_year or hebrew_year not between 1 and 20000 then return false; end if;
 end loop;
 return true;
end $$;
-- Adds one research event in a single step, so a retry or two saves at once never make a second timeline or copy.
-- Everyone who changes a project's timelines first locks the project row; names stay free to repeat elsewhere.
create function public.add_project_timeline_event(p_project bigint,p_id uuid,p_title text,p_event jsonb) returns text language plpgsql security definer set search_path='' as $$
declare t private.project_timelines%rowtype; v_title text:=btrim(p_title);
begin
 if not public.project_timelines_available() or not private.can_edit(p_project) or not public.has_current_legal_acceptance(auth.uid()) then raise exception 'Timeline unavailable' using errcode='42501'; end if;
 if (p_id is null)=(p_title is null) or p_id is null and char_length(v_title) not between 1 and 120 or p_event is null or p_event->>'catalogId' is null or not private.valid_project_timeline_events(jsonb_build_array(p_event)) then raise exception 'Invalid timeline' using errcode='22023'; end if;
 perform 1 from public.projects where id=p_project for no key update;
 if not found then raise exception 'Timeline unavailable' using errcode='42501'; end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found or not private.can_edit(p_project) then raise exception 'Timeline unavailable' using errcode='42501'; end if;
 -- Older timelines may share a name: the one that already holds the event answers for them.
 select * into t from private.project_timelines x where x.project_id=p_project and (x.id=p_id or p_id is null and x.title=v_title)
  order by exists(select 1 from jsonb_array_elements(x.events) e where e->>'catalogId'=p_event->>'catalogId') desc,x.updated_at desc,x.id limit 1;
 if found and exists(select 1 from jsonb_array_elements(t.events) e where e->>'catalogId'=p_event->>'catalogId') then return 'present'; end if;
 if p_id is null then
  if t.id is not null then return 'name-taken'; end if;
  if (select count(*) from private.project_timelines where project_id=p_project)>=20 then return 'project-full'; end if;
  insert into private.project_timelines(project_id,title,events) values(p_project,v_title,jsonb_build_array(p_event));
  return 'added';
 end if;
 if t.id is null then return 'gone'; end if;
 if jsonb_array_length(t.events)>=100 or not private.valid_project_timeline_events(t.events||p_event) then return 'timeline-full'; end if;
 update private.project_timelines set events=t.events||p_event,revision=revision+1,updated_at=now() where id=t.id;
 return 'added';
end $$;
revoke all on function public.add_project_timeline_event(bigint,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.add_project_timeline_event(bigint,uuid,text,jsonb) to authenticated;
commit;
