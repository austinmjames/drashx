-- Run after rls_smoke.sql. Uses disposable scripture, projects, and roles.
begin;
insert into public.projects(slug,title,owner_id) values
 ('insert-gap-fixture','Gap fixture','11111111-1111-4111-8111-111111111111'),
 ('insert-gap-other','Other gap fixture','11111111-1111-4111-8111-111111111111');
insert into public.project_members(project_id,user_id,role)
select p.id,a.user_id::uuid,a.role from public.projects p cross join (values
 ('22222222-2222-4222-8222-222222222222','editor'),
 ('44444444-4444-4444-8444-444444444444','viewer')
) a(user_id,role) where p.slug='insert-gap-fixture';
do $$ begin
 if to_regprocedure('private.has_project_permission(bigint,text)') is not null then
   update public.project_members set role='viewer',access_level='custom',permissions=array['add_commentary']
   where project_id=(select id from public.projects where slug='insert-gap-fixture')
    and user_id='22222222-2222-4222-8222-222222222222';
 end if;
end $$;
select set_config('drashx.insert_gap_project',id::text,true) from public.projects where slug='insert-gap-fixture';
select set_config('drashx.insert_gap_other',id::text,true) from public.projects where slug='insert-gap-other';
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ declare
 p bigint:=current_setting('drashx.insert_gap_project')::bigint;
 other bigint:=current_setting('drashx.insert_gap_other')::bigint;
 v bigint:=(select id from public.verses where osis_id='Gen.1.1');
 other_verse bigint:=(select id from public.verses where osis_id='Gen.1.2');
 middle bigint; head bigint; tail bigint; other_id bigint; other_verse_id bigint;
 doc jsonb:='{"type":"doc","content":[]}';
begin
 middle:=public.studio_insert_commentary(p,v,'lemma','First note','First authored text',doc,null,'[{"sort_order":1,"body":"An atomic note"}]',null,null);
 head:=public.studio_insert_commentary(p,v,'lemma','Head','Head text',doc,null,'[]',null,middle);
 tail:=public.studio_insert_commentary(p,v,'lemma','Tail','Tail text',doc,null,'[]',middle,null);
 other_id:=public.studio_insert_commentary(other,v,'lemma','In other project','Other text',doc,null,'[]',null,null);
 other_verse_id:=public.studio_insert_commentary(p,other_verse,'lemma','In other verse','Other verse text',doc,null,'[]',null,null);
 perform set_config('drashx.gap_first',middle::text,true);
 perform set_config('drashx.gap_head',head::text,true);
 perform set_config('drashx.gap_tail',tail::text,true);
 if (select array_agg(id order by sort_order,id) from public.commentaries where project_id=p and verse_id=v)
   is distinct from array[head,middle,tail]
   or not exists(select 1 from public.commentary_footnotes where commentary_id=middle and body='An atomic note')
 then raise exception 'Head/tail order or atomic footnote persistence failed'; end if;
 begin
   perform public.studio_insert_commentary(p,v,'lemma','Stale empty','Stale',doc,null,'[]',null,null);
   raise exception 'Expected stale empty gap';
 exception when serialization_failure then null; end;
 begin
   perform public.studio_insert_commentary(p,v,'lemma','Stale adjacency','Stale',doc,null,'[]',head,tail);
   raise exception 'Expected stale adjacency';
 exception when serialization_failure then null; end;
 begin
   perform public.studio_insert_commentary(p,v,'lemma','Wrong scope','Invalid',doc,null,'[]',other_id,other_verse_id);
   raise exception 'Expected anchors limited to project and verse';
 exception when serialization_failure then null; end;
 begin
   perform public.studio_insert_commentary(p,v,'lemma','Rolled back','Invalid',doc,null,
     '[{"sort_order":1,"body":"A"},{"sort_order":1,"body":"B"}]',head,middle);
   raise exception 'Expected invalid duplicate footnotes';
 exception when cardinality_violation then null; end;
 if exists(select 1 from public.commentaries where title='Rolled back')
   or (select array_agg(id order by sort_order,id) from public.commentaries where project_id=p and verse_id=v)
    is distinct from array[head,middle,tail]
 then raise exception 'A failed save changed the note list'; end if;
end $$;

select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ declare
 p bigint:=current_setting('drashx.insert_gap_project')::bigint;
 v bigint:=(select id from public.verses where osis_id='Gen.1.1');
 head bigint:=current_setting('drashx.gap_head')::bigint;
 middle bigint:=current_setting('drashx.gap_first')::bigint;
 tail bigint:=current_setting('drashx.gap_tail')::bigint;
 inserted bigint;
begin
 inserted:=public.studio_insert_commentary(p,v,'lemma','Between','Second author', '{"type":"doc","content":[]}',null,'[]',head,middle);
 if (select array_agg(id order by sort_order,id) from public.commentaries where project_id=p and verse_id=v)
  is distinct from array[head,inserted,middle,tail]
  or not exists(select 1 from public.commentaries where id=inserted and author_id=auth.uid())
  or not exists(select 1 from public.commentaries where id=middle and body='First authored text')
 then raise exception 'Exact inner insertion or authorship was not preserved'; end if;
end $$;

select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$ begin
 begin
   perform public.studio_insert_commentary(current_setting('drashx.insert_gap_project')::bigint,
    (select id from public.verses where osis_id='Gen.1.1'),'lemma','Viewer note','Not allowed','{"type":"doc"}',null,'[]',null,null);
   raise exception 'Viewer can insert';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ declare
 p bigint:=current_setting('drashx.insert_gap_project')::bigint;
 v bigint:=(select id from public.verses where osis_id='Gen.1.1');
 head bigint:=current_setting('drashx.gap_head')::bigint;
 tail bigint:=current_setting('drashx.gap_tail')::bigint;
 ids bigint[];
begin
 perform public.studio_move_commentary(p,v,tail,-1);
 select array_agg(id order by sort_order,id) into ids from public.commentaries where project_id=p and verse_id=v;
 if ids[3] is distinct from tail then raise exception 'Legacy move did not work after insert'; end if;
 perform public.studio_reorder_commentary(p,v,array[ids[4],ids[3],ids[2],ids[1]]);
 if (select id from public.commentaries where project_id=p and verse_id=v order by sort_order,id limit 1)
  is distinct from ids[4] then raise exception 'Legacy reorder did not work after insert'; end if;
 begin
   perform public.studio_insert_commentary(p,v,'lemma','Stale head','Stale','{"type":"doc"}',null,'[]',null,head);
   raise exception 'Expected stale head after reorder';
 exception when serialization_failure then null; end;
end $$;
rollback;
