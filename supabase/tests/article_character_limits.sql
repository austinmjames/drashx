-- #282 native schema smoke, all data and activation rolled back.
begin;
alter table auth.users add column if not exists raw_app_meta_data jsonb default '{}'::jsonb;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id) values('28210000-0000-4000-8000-000000000001'),('28210000-0000-4000-8000-000000000002');
insert into public.projects(slug,title,owner_id) values('article-limit-ci','Article limit CI','28210000-0000-4000-8000-000000000001');
select set_config('drashx.article_limit_fixture',(select id::text from public.projects where slug='article-limit-ci'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','28210000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('drashx.article_limit_fixture')::bigint;begin
 if public.my_article_character_limit(p)<>20000 then raise exception 'article cap must default off';end if;
 begin
  insert into public.chapter_intro_articles(project_id,scope,title,body) values(p,'project','Off cap',repeat('a',20001));
  raise exception 'paused cap bypass';
 exception when sqlstate '22023' then null;end;
end$$;
reset role;
update private.article_limit_controls set enabled=true;
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.article_limit_fixture')::bigint;begin
 if public.my_article_character_limit(p)<>50000 then raise exception 'Free article limit';end if;
 insert into public.chapter_intro_articles(project_id,scope,title,body) values(p,'project','Free boundary',repeat(chr(128512),50000));
 begin
  insert into public.chapter_intro_articles(project_id,scope,title,body) values(p,'project','Free overflow',repeat(chr(128512),50001));
  raise exception 'Free cap bypass';
 exception when sqlstate '22023' then null;end;
end$$;
reset role;
update auth.users set raw_app_meta_data=jsonb_build_object('drashx_author_pro_until',to_char(now()+interval '1 day','YYYY-MM-DD"T"HH24:MI:SS"Z"')) where id='28210000-0000-4000-8000-000000000001';
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.article_limit_fixture')::bigint;begin
 if public.my_article_character_limit(p)<>150000 then raise exception 'verified Pro article limit';end if;
 insert into public.chapter_intro_articles(project_id,scope,title,body) values(p,'project','Saved Pro',repeat(chr(128512),150000));
end$$;
reset role;
update auth.users set raw_app_meta_data='{}' where id='28210000-0000-4000-8000-000000000001';
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.article_limit_fixture')::bigint;begin
 update public.chapter_intro_articles set body=repeat('a',120000) where project_id=p and title='Saved Pro';
 begin
  update public.chapter_intro_articles set body=repeat('b',120001) where project_id=p and title='Saved Pro';
  raise exception 'expired cap growth bypass';
 exception when sqlstate '22023' then null;end;
 if (select char_length(body) from public.chapter_intro_articles where project_id=p and title='Saved Pro')<>120000 then raise exception 'saved Pro content was not preserved';end if;
end$$;
select set_config('request.jwt.claim.sub','28210000-0000-4000-8000-000000000002',true);
do $$declare p bigint:=current_setting('drashx.article_limit_fixture')::bigint;begin
 if public.my_article_character_limit(p) is not null or exists(select 1 from public.chapter_intro_articles where project_id=p) then raise exception 'outsider accessed private article';end if;
end$$;
reset role;
-- #284 tables: whole and bounded, and their text is the article's text.
do $$declare cell jsonb:='{"type":"tableCell","content":[{"type":"paragraph","content":[{"type":"text","text":"a"}]}]}'; line jsonb; wide jsonb;begin
 line:=jsonb_build_object('type','tableRow','content',jsonb_build_array(cell,cell));
 if private.article_doc_text(jsonb_build_object('type','doc','content',jsonb_build_array(jsonb_build_object('type','table','content',jsonb_build_array(line,line)))),'',0)<>'a'||chr(10)||'a'||chr(10)||'a'||chr(10)||'a' then raise exception 'table text';end if;
 wide:=jsonb_build_object('type','tableRow','content',(select jsonb_agg(cell) from generate_series(1,9)));
 begin
  perform private.article_doc_text(jsonb_build_object('type','doc','content',jsonb_build_array(jsonb_build_object('type','table','content',jsonb_build_array(wide)))),'',0);
  raise exception 'wide table accepted';
 exception when sqlstate '22023' then null;end;
 for wide in select jsonb_set(cell,'{attrs}',attrs,true) from (values
  ('{"colspan":9}'::jsonb),('{"rowspan":2}'::jsonb),('{"colwidth":[24]}'::jsonb),
  ('{"colspan":"1"}'::jsonb)
 ) as a(attrs) union all select '{"type":"tableCell","content":[]}'::jsonb loop
  begin
   perform private.article_doc_text(wide,'tableRow',0);
   raise exception 'unsupported table cell accepted';
  exception when sqlstate '22023' then null;end;
 end loop;
 if private.article_doc_text(jsonb_set(cell,'{attrs}','{"colspan":1,"rowspan":1,"colwidth":null}'::jsonb,true),'tableRow',0)<>'a'
  then raise exception 'valid unit cell refused';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','28210000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('drashx.article_limit_fixture')::bigint;
 doc jsonb:='{"type":"doc","content":[{"type":"table","content":[{"type":"tableRow","content":[{"type":"tableCell","content":[{"type":"paragraph","content":[{"type":"text","text":"a"}]}]}]}]}]}';
begin
 insert into public.chapter_intro_articles(project_id,scope,title,body,body_doc) values(p,'project','Unit table','a',doc);
 begin
  insert into public.chapter_intro_articles(project_id,scope,title,body,body_doc)
  values(p,'project','Invalid table','a',jsonb_set(doc,'{content,0,content,0,content,0,attrs}','{"colspan":9}'::jsonb,true));
  raise exception 'invalid table direct write accepted';
 exception when sqlstate '22023' then null;end;
end$$;
reset role;
-- #285 references: their words are the article's words, and nothing else gets in.
do $$declare ref jsonb; doc jsonb;begin
 ref:='{"type":"articleReference","attrs":{"articleId":7,"label":"Creation overview"}}';
 doc:=jsonb_build_object('type','doc','content',jsonb_build_array(jsonb_build_object('type','paragraph','content',jsonb_build_array('{"type":"text","text":"See "}'::jsonb,ref))));
 if private.article_doc_text(doc,'',0)<>'See Creation overview' then raise exception 'reference text';end if;
 if private.article_text_trim(private.article_doc_text(private.portable_doc(doc),'',0))<>'See Creation overview' then raise exception 'copied reference text';end if;
 if private.article_doc_text(jsonb_set(ref,'{attrs,articleId}','9007199254740991'::jsonb),'paragraph',0)<>'Creation overview' then raise exception 'safe ID rejected';end if;
 for ref in select v from (values
  ('{"type":"articleReference","attrs":{"articleId":9007199254740992,"label":"a"}}'::jsonb),
  ('{"type":"articleReference"}'::jsonb),('{"type":"articleReference","attrs":{"articleId":"7","label":"a"}}'),('{"type":"articleReference","attrs":{"articleId":0,"label":"a"}}'),
  ('{"type":"articleReference","attrs":{"articleId":1.5,"label":"a"}}'),('{"type":"articleReference","attrs":{"articleId":7,"label":" "}}'),('{"type":"articleReference","attrs":{"articleId":7}}'),
  (jsonb_build_object('type','articleReference','attrs',jsonb_build_object('articleId',7,'label',repeat('a',201)))),
  ('{"type":"articleReference","attrs":{"articleId":7,"label":"a"},"content":[]}')) x(v) loop
  begin
   perform private.article_doc_text(ref,'paragraph',0);raise exception 'reference accepted %',ref using errcode='P0001';
  exception when sqlstate '22023' then null;end;
 end loop;
end$$;
rollback;
