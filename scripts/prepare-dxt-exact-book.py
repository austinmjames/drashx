#!/usr/bin/env python3
"""Prepare one independently reviewed, bijective DXT source book in a local candidate.
Never writes to a hosted database. Non-bijective or incomplete books need explicit crosswalks; don't force them through this importer.
"""
import argparse
import gzip
import hashlib
import json
import re
from pathlib import Path

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def checked(path, digest):
    raw=path.read_bytes()
    if sha(raw)!=digest: raise ValueError(f"Unexpected input hash: {path.name}")
    return json.loads(gzip.decompress(raw))

def dump(obj):
    return json.dumps(obj,ensure_ascii=False,indent=2)+"\n"

def save(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(dump(obj),encoding="utf-8")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ["pilot","review","root","plan"]:
        p.add_argument("--"+name,type=Path,required=True)
    for name in ["pilot-sha","review-sha","source-sha","category","category-title","language-label","audit"]:
        p.add_argument("--"+name,required=True)
    p.add_argument("--religion",action="append",default=[])
    args=p.parse_args()
    pilot=checked(args.pilot,args.pilot_sha); review=checked(args.review,args.review_sha)
    if review["source"]["sha256"]!=args.source_sha or pilot["collection"]!=review["collection"]: raise ValueError("Source bundle provenance mismatch")
    if pilot["state"]!="original-source-pilot": raise ValueError("Expected independently sourced pilot")
    if pilot["license"] not in ["public-domain","cc-by-4.0","cc-by-sa-4.0","cc-by-3.0"]: raise ValueError("Unreviewed original license")
    slug=pilot["slug"]; osis=pilot["osis"]; category=args.category
    if not all(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",x) for x in [slug,category]): raise ValueError("Invalid catalog slug")
    if not re.fullmatch(r"[A-Za-z0-9-]{1,40}",osis): raise ValueError("Invalid stable reference prefix")
    if not args.audit.strip() or not pilot["source"].startswith("https://") or "drive.google.com" in pilot["source"]: raise ValueError("Missing public witness or audit")
    verses=pilot["verses"]; mapping=pilot["sourceMapping"]
    if len(verses)!=pilot["unitCount"] or len(mapping)!=len(verses): raise ValueError("Incomplete source pilot")
    native={v["osisId"]:v for v in verses}; units_by_id={u["id"]:u for u in review["units"]}
    assert len(native)==len(verses) and len(units_by_id)==len(review["units"])
    # This pipeline never silently narrows a work. A selected book must contain every normalized source unit.
    book_keys={units_by_id[m["sourceUnitKey"]]["bookKey"] for m in mapping}
    if len(book_keys)!=1: raise ValueError("Pilot spans several source books")
    book_key=next(iter(book_keys))
    expected={u["id"] for u in review["units"] if u["bookKey"]==book_key}
    assert expected=={m["sourceUnitKey"] for m in mapping} and len(expected)==len(mapping)
    used=set(); entries=[]
    for m in mapping:
        u=units_by_id[m["sourceUnitKey"]]; ids=m["nativeOsisIds"]
        if len(ids)!=1 or ids[0] in used: raise ValueError("Requires explicit span alignment")
        used.add(ids[0]); v=native[ids[0]]
        assert v["osisId"]==f"{osis}.{v['chapter']}.{v['number']}"
        assert v["original"].strip() and not v["omittedInBase"] and v["translation"]==u["body"]
        assert m["sourceRef"]==u["ref"] and m["notes"]==len(u["footnotes"])
        assert v["chapter"]==u["chapter"] and v["number"]==u["unitNumber"]
        notes=[]
        for f in u["footnotes"]:
            md=f["sourceMetadata"]; sources=md.get("sources",[])
            assert isinstance(sources,list) and all(isinstance(x,str) and x.strip() for x in sources)
            assert not any("drive.google.com/" in x for x in sources)
            notes.append({"id":f["id"],"ordinal":f["position"],"label":md.get("label") or None,"title":md.get("title") or None,
                          "anchor":md.get("anchor") or None,"suppliedId":md.get("id") or None,"type":f["type"],"body":f["body"],"sources":sources})
        entries.append({"sourceUnitKey":u["id"],"sourceChapterKey":u["chapterId"],"unitNumber":u["unitNumber"],"sourceRef":u["ref"],"body":u["body"],
                        "alignmentState":"review","proposal":{"nativeOsisIds":ids,"status":"reference-match-review"},"notes":notes})
    assert used==set(native)
    chapters=[]
    source_chapters=[c for c in review["chapters"] if c["bookKey"]==book_key]; source_chapter_ids={c["id"] for c in source_chapters}
    assert {u["sourceChapterKey"] for u in entries}==source_chapter_ids
    source_headings=pilot.get("sourceHeadingMetadata") or {}
    for c in source_chapters:
        heading=c["sourceMetadata"].get("superscription")
        if not isinstance(heading,str) or not heading.strip(): heading=None
        if c["chapter"]==1 and source_headings:
            if set(source_headings)!={"0.1"}: raise ValueError("Unmapped source heading metadata")
            heading="\n".join(x for x in [heading,"Original witness title: "+source_headings["0.1"]] if x)
        chapters.append({"sourceChapterKey":c["id"],"sourceBookKey":slug,"chapterNumber":c["chapter"],"label":f"{pilot['title']} {c['chapter']}","heading":heading})
    assert len(chapters)==pilot["chapterCount"] and sum(len(u["notes"]) for u in entries)==pilot["footnoteCount"]
    source_url="https://www.drashx.com/legal/attributions"
    title="DrashX Translation (DXT 2026)"
    credit=f"{title}. Owner-released public-domain English rendering; original witness credited separately."
    original={"license":pilot["license"],"attribution":pilot["attribution"],"sourceUrl":pilot["source"],"editable":False}
    translation={"license":"public-domain","attribution":credit,"sourceUrl":source_url,"editable":True}
    plan={"editionSlug":"dxt-2026","editionTitle":title,"work":slug,"license":"public-domain","rightsReviewed":False,"published":False,
          "sourceSha256":args.source_sha,"sourceUrl":source_url,"attribution":credit,
          "expectedChapters":len(chapters),"expectedUnits":len(entries),"expectedFootnotes":pilot["footnoteCount"],"chapters":chapters,"units":entries}
    # Private proof files do not go in the repository or public site.
    args.plan.mkdir(parents=True,exist_ok=True)
    save(args.plan/f"{slug}.draft.json",plan)
    save(args.plan/f"{slug}.audit.json",{"book":slug,"pilotSha256":args.pilot_sha,"reviewSha256":args.review_sha,"bundleSha256":args.source_sha,
         "originalSha256":pilot["originalSha256"],"chapters":len(chapters),"units":len(entries),"notes":pilot["footnoteCount"],"witness":original,"review":args.audit})
    spec={"id":slug,"category":category,"categoryTitle":args.category_title,"religions":args.religion,"pickerTitle":pilot["title"],"title":pilot["title"],
          "languageCode":pilot["language"],"direction":pilot["direction"],"structure":"chapter-verse","chapterLabel":"Chapter","verseLabel":"Verse","originalLabel":args.language_label,
          "translationTitle":title,"translationSlug":f"dxt-2026-{slug}","original":original,"translation":translation,
          "books":[{"osis":osis,"slug":slug,"title":pilot["title"],"sortOrder":1}]}
    # Incremental registry of source-reviewed, checked books only.
    registry_path=args.root/"data/dxt-exact-reviewed-books.json"
    specs=json.loads(registry_path.read_text()) if registry_path.exists() else []
    if any(s["id"]==slug and s!=spec for s in specs): raise ValueError("Conflicting registered work")
    if not any(s["id"]==slug for s in specs): specs.append(spec)
    save(registry_path,specs)
    (args.root/"data/dxt-exact-reviewed-books.ts").write_text("// Generated by scripts/prepare-dxt-exact-book.py; review-gated book identities.\nexport const DXT_EXACT_REVIEWED_BOOKS = "+json.dumps(specs,ensure_ascii=False,indent=2)+" as const;\n",encoding="utf-8")
    texts=args.root/"data/texts"
    book={"osis":osis,"slug":slug,"title":pilot["title"],"abbreviation":osis,"sortOrder":1,"verses":verses}
    book_path=texts/slug/f"{slug}.json"
    if book_path.exists() and json.loads(book_path.read_text())!=book: raise ValueError("Refusing to overwrite source text")
    save(book_path,book)
    manifest=json.loads((texts/"manifest.json").read_text())
    work={"slug":slug,"title":pilot["title"],"languageCode":spec["languageCode"],"direction":spec["direction"],
          **original,"baseTranslation":{"slug":spec["translationSlug"],"title":title,"languageCode":"en",**translation},"books":[{"file":f"{slug}/{slug}.json"}]}
    if any(w["slug"]==slug and w!=work for w in manifest["works"]): raise ValueError("Conflicting manifest work")
    if not any(w["slug"]==slug for w in manifest["works"]): manifest["works"].append(work)
    save(texts/"manifest.json",manifest)
    catalog=json.loads((texts/"catalog.json").read_text())
    row={"osis":osis,"slug":slug,"title":pilot["title"],"abbreviation":osis,"sortOrder":1,"work":slug,"direction":spec["direction"],
         "languageCode":spec["languageCode"],"translationTitle":title,"license":original["license"],"attribution":original["attribution"],"editable":False,
         "translationLicense":translation["license"],"translationAttribution":credit,"translationEditable":True,
         "chapters":sorted({v["chapter"] for v in verses}),"verses":len(verses)}
    if any(b["slug"]==slug and b!=row for b in catalog["books"]): raise ValueError("Conflicting catalog book")
    if any(b["osis"]==osis and b["slug"]!=slug for b in catalog["books"]): raise ValueError("Duplicate stable reference prefix")
    if not any(b["slug"]==slug for b in catalog["books"]): catalog["books"].append(row)
    rights={"slug":slug,"original":original,"translation":translation}
    works=catalog.setdefault("works",[])
    if any(w["slug"]==slug and w!=rights for w in works): raise ValueError("Conflicting catalog rights")
    if not any(w["slug"]==slug for w in works): works.append(rights)
    save(texts/"catalog.json",catalog)
    print(f"{slug}: {len(chapters)} chapters, {len(entries)} complete source units, {pilot['footnoteCount']} notes; local preparation only.")
if __name__=="__main__": main()
