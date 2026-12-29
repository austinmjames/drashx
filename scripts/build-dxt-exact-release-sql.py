#!/usr/bin/env python3
"""Build an additive transaction for one source-reviewed DXT work; never connects to a database.
The generated SQL is for isolated QA first, then scoped approval. Existing rows are compared, not overwritten.
"""
import argparse,json,hashlib
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--root",type=Path,required=True);p.add_argument("--plan",type=Path,required=True)
p.add_argument("--slug",required=True);p.add_argument("--output",type=Path,required=True)
a=p.parse_args()
def read(path):return json.loads(path.read_text())
spec=next(x for x in read(a.root/"data/dxt-exact-reviewed-books.json") if x["id"]==a.slug)
book=read(a.root/"data/texts"/a.slug/f"{a.slug}.json")
plan=read(a.plan/f"{a.slug}.draft.json");audit=read(a.plan/f"{a.slug}.audit.json")
assert plan["work"]==a.slug and plan["published"] is False and plan["rightsReviewed"] is False and audit["bundleSha256"]==plan["sourceSha256"]
assert len(book["verses"])==plan["expectedUnits"] and all(u["alignmentState"]=="review" and len(u["proposal"]["nativeOsisIds"])==1 for u in plan["units"])
payload=json.dumps({"spec":spec,"book":book,"plan":plan},ensure_ascii=False,separators=(",",":"))
tag="$dxt_payload_"+hashlib.sha256(payload.encode()).hexdigest()[:20]+"$"
assert tag not in payload and "$dxt_exact$" not in payload
sql="""begin;
do $dxt_exact$
declare
  payload jsonb := PAYLOAD;
  s jsonb:=payload->'spec'; b jsonb:=payload->'book'; p jsonb:=payload->'plan';
  cat bigint; wid bigint; bid bigint; tid bigint; cid bigint; vid bigint; eid bigint;
  v jsonb; ch jsonb; u jsonb; n jsonb; rel text; inserted boolean; published timestamptz;
begin
  -- Serializes this importer with itself; unique constraints provide the final collision check.
  perform pg_advisory_xact_lock(hashtextextended('drashx:dxt-exact-catalog',0));
  select id into cat from public.categories where parent_id is null and slug=s->>'category';
  if cat is null then
    insert into public.categories(parent_id,slug,name,sort) values(null,s->>'category',s->>'categoryTitle',coalesce((select max(sort)+1 from public.categories where parent_id is null),1)) returning id into cat;
    for rel in select jsonb_array_elements_text(s->'religions') loop
      insert into public.category_religions(category_id,religion) values(cat,rel);
    end loop;
  elsif not exists(select 1 from public.categories where id=cat and name=s->>'categoryTitle') then
    raise exception 'Existing category title differs';
  end if;
  select id into wid from public.works where slug=s->>'id';
  inserted:=wid is null;
  if inserted then
    if exists(select 1 from public.books where slug=b->>'slug' or osis_code=b->>'osis') then raise exception 'Book identity already belongs to another work';end if;
    insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order,category_id)
    values(s->>'id',s->>'title',s->>'languageCode',s->>'direction',s#>>'{original,license}',s#>>'{original,sourceUrl}',s#>>'{original,attribution}',coalesce((select max(sort_order)+1 from public.works),1),cat) returning id into wid;
  end if;
  if not exists(select 1 from public.works w where w.id=wid and w.title=s->>'title' and w.language_code=s->>'languageCode' and w.direction=s->>'direction' and w.license=s#>>'{original,license}' and w.source_url=s#>>'{original,sourceUrl}' and w.attribution=s#>>'{original,attribution}' and w.category_id=cat) then raise exception 'Existing work differs';end if;
  if inserted then
    insert into public.translations(slug,title,language_code,license,source_url,attribution)
    values(s->>'translationSlug',s->>'translationTitle','en',s#>>'{translation,license}',s#>>'{translation,sourceUrl}',s#>>'{translation,attribution}') returning id into tid;
    insert into public.work_base_translations(work_id,translation_id) values(wid,tid);
    insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order,category_id)
    values(wid,b->>'slug',b->>'title',b->>'abbreviation',b->>'osis',(b->>'sortOrder')::int,cat) returning id into bid;
  else
    select id into tid from public.translations where slug=s->>'translationSlug';
    select id into bid from public.books where work_id=wid and slug=b->>'slug';
  end if;
  if not exists(select 1 from public.translations t join public.work_base_translations wb on wb.translation_id=t.id where t.id=tid and wb.work_id=wid and t.title=s->>'translationTitle' and t.language_code='en' and t.license=s#>>'{translation,license}' and t.source_url=s#>>'{translation,sourceUrl}' and t.attribution=s#>>'{translation,attribution}') then raise exception 'Existing translation differs';end if;
  if not exists(select 1 from public.books bk where bk.id=bid and bk.work_id=wid and bk.title=b->>'title' and bk.abbreviation=b->>'abbreviation' and bk.osis_code=b->>'osis' and bk.sort_order=(b->>'sortOrder')::int and bk.category_id=cat) or (select count(*) from public.books where work_id=wid)<>1 then raise exception 'Existing book differs';end if;
  for v in select value from jsonb_array_elements(b->'verses') loop
    select id into cid from public.chapters where book_id=bid and number=(v->>'chapter')::int;
    if inserted and cid is null then insert into public.chapters(book_id,number) values(bid,(v->>'chapter')::int) returning id into cid;end if;
    if inserted then
      insert into public.verses(chapter_id,number,suffix,osis_id,original_text,omitted_in_base)
      values(cid,(v->>'number')::int,'',v->>'osisId',v->>'original',false) returning id into vid;
      insert into public.verse_translations(verse_id,translation_id,body) values(vid,tid,v->>'translation');
    end if;
    if not exists(select 1 from public.verses vv join public.verse_translations t on t.verse_id=vv.id where vv.chapter_id=cid and vv.number=(v->>'number')::int and vv.suffix='' and vv.osis_id=v->>'osisId' and vv.original_text=v->>'original' and not vv.omitted_in_base and t.translation_id=tid and t.body=v->>'translation') then raise exception 'Native or base wording differs';end if;
  end loop;
  if (select count(*) from public.chapters where book_id=bid)<>(p->>'expectedChapters')::int or (select count(*) from public.verses v0 join public.chapters c on c.id=v0.chapter_id where c.book_id=bid)<>(p->>'expectedUnits')::int then raise exception 'Native counts differ';end if;
  select id,published_at into eid,published from public.scripture_edition_collections where work_id=wid and edition_slug=p->>'editionSlug';
  if eid is null then
    if not inserted then raise exception 'Existing native work has no matching reviewed edition; separate reconciliation required';end if;
    insert into public.scripture_edition_collections(work_id,edition_slug,edition_title,license,attribution,source_url,source_sha256,expected_chapters,expected_units,expected_footnotes)
    values(wid,p->>'editionSlug',p->>'editionTitle',p->>'license',p->>'attribution',p->>'sourceUrl',p->>'sourceSha256',(p->>'expectedChapters')::int,(p->>'expectedUnits')::int,(p->>'expectedFootnotes')::int) returning id into eid;
  elsif inserted then raise exception 'Unexpected existing edition';end if;
  if not exists(select 1 from public.scripture_edition_collections e where e.id=eid and e.edition_title=p->>'editionTitle' and e.license=p->>'license' and e.attribution=p->>'attribution' and e.source_url=p->>'sourceUrl' and e.source_sha256=p->>'sourceSha256' and e.expected_chapters=(p->>'expectedChapters')::int and e.expected_units=(p->>'expectedUnits')::int and e.expected_footnotes=(p->>'expectedFootnotes')::int and e.expected_heading_anchors=0) then raise exception 'Edition metadata differs';end if;
  for ch in select value from jsonb_array_elements(p->'chapters') loop
    if inserted then insert into public.scripture_edition_chapters(edition_id,source_chapter_key,source_book_key,chapter_number,label,heading)
      values(eid,ch->>'sourceChapterKey',ch->>'sourceBookKey',(ch->>'chapterNumber')::int,ch->>'label',ch->>'heading');end if;
    if not exists(select 1 from public.scripture_edition_chapters c where c.edition_id=eid and c.source_chapter_key=ch->>'sourceChapterKey' and c.source_book_key=ch->>'sourceBookKey' and c.chapter_number=(ch->>'chapterNumber')::int and c.label=ch->>'label' and c.heading is not distinct from ch->>'heading') then raise exception 'Edition chapter differs';end if;
  end loop;
  for u in select value from jsonb_array_elements(p->'units') loop
    select v0.id into vid from public.verses v0 join public.chapters c on c.id=v0.chapter_id where c.book_id=bid and v0.osis_id=u#>>'{proposal,nativeOsisIds,0}';
    if vid is null then raise exception 'Missing original anchor';end if;
    if inserted then
      insert into public.scripture_edition_units(edition_id,source_unit_key,source_chapter_key,unit_number,source_ref,body,alignment_state)
      values(eid,u->>'sourceUnitKey',u->>'sourceChapterKey',(u->>'unitNumber')::int,u->>'sourceRef',u->>'body','mapped');
      insert into public.scripture_edition_unit_anchors(edition_id,source_unit_key,verse_id,ordinal) values(eid,u->>'sourceUnitKey',vid,1);
    end if;
    if not exists(select 1 from public.scripture_edition_units eu join public.scripture_edition_unit_anchors ea on ea.edition_id=eu.edition_id and ea.source_unit_key=eu.source_unit_key where eu.edition_id=eid and eu.source_unit_key=u->>'sourceUnitKey' and eu.source_chapter_key=u->>'sourceChapterKey' and eu.unit_number=(u->>'unitNumber')::int and eu.source_ref=u->>'sourceRef' and eu.body=u->>'body' and eu.alignment_state='mapped' and eu.variant_note is null and ea.verse_id=vid and ea.ordinal=1) then raise exception 'Mapped edition wording differs';end if;
    for n in select value from jsonb_array_elements(u->'notes') loop
      if inserted then insert into public.scripture_edition_footnotes(edition_id,source_unit_key,ordinal,source_note_key,label,title,anchor,supplied_note_id,note_type,body,sources)
        values(eid,u->>'sourceUnitKey',(n->>'ordinal')::int,n->>'id',n->>'label',n->>'title',n->>'anchor',n->>'suppliedId',n->>'type',n->>'body',n->'sources');end if;
      if not exists(select 1 from public.scripture_edition_footnotes f where f.edition_id=eid and f.source_unit_key=u->>'sourceUnitKey' and f.ordinal=(n->>'ordinal')::int and f.source_note_key=n->>'id' and f.label is not distinct from n->>'label' and f.title is not distinct from n->>'title' and f.anchor is not distinct from n->>'anchor' and f.supplied_note_id is not distinct from n->>'suppliedId' and f.note_type=n->>'type' and f.body=n->>'body' and f.sources=n->'sources') then raise exception 'Source footnote differs';end if;
    end loop;
  end loop;
  if (select count(*) from public.scripture_edition_chapters where edition_id=eid)<>(p->>'expectedChapters')::int
    or (select count(*) from public.scripture_edition_units where edition_id=eid)<>(p->>'expectedUnits')::int
    or (select count(*) from public.scripture_edition_unit_anchors where edition_id=eid)<>(p->>'expectedUnits')::int
    or (select count(*) from public.scripture_edition_footnotes where edition_id=eid)<>(p->>'expectedFootnotes')::int
    or exists(select 1 from public.scripture_edition_heading_anchors where edition_id=eid) then raise exception 'Edition totals differ';end if;
  -- Activate only this exact edition, in the same transaction as its new canonical rows.
  if published is null then
    update public.scripture_edition_collections set rights_reviewed=true,published_at=now() where id=eid;
  elsif not exists(select 1 from public.scripture_edition_collections where id=eid and rights_reviewed) then raise exception 'Existing edition rights not reviewed';end if;
end
$dxt_exact$;
commit;
""".replace("PAYLOAD",tag+payload+tag+"::jsonb")
assert len(sql.encode())<1_900_000,"split only using a reviewed atomic method"
a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(sql)
print(a.slug,len(sql.encode()),hashlib.sha256(sql.encode()).hexdigest())
