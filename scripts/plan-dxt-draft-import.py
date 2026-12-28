#!/usr/bin/env python3
"""Create private, review-only draft plans for corpora with a tested crosswalk.
No SQL is executed. The plan never claims rights, publication, or final alignment.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

CORE = {"tanakh": "tanakh", "new-testament": "nt", "book-of-mormon": "book-of-mormon", "quran": "quran"}
def read(path):
    return json.load(gzip.open(path, "rt"))
def sha(value):
    return hashlib.sha256(value).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--review",type=Path,required=True)
    p.add_argument("--core",type=Path,required=True)
    p.add_argument("--quran",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    args=p.parse_args()
    manifest=json.load(open(args.review/"manifest.json"))
    core=read(args.core);quran=read(args.quran)
    assert core["purpose"].startswith("reference audit") and quran["purpose"]=="reference audit only"
    crosswalk={}
    for row in core["rows"]+quran["rows"]:
        col=row["collection"]
        ch,v=map(int,row["source_ref"].split("."))
        key=(col, f"surah-{ch:03d}" if col=="quran" else row["book"], ch, v)
        if key in crosswalk:raise ValueError(f"Duplicate crosswalk key: {key}")
        crosswalk[key]=row
    used=set();plans=[];deferred=[];args.output.mkdir(parents=True,exist_ok=True)
    for meta in manifest["collections"]:
        name=meta["collection"]
        if name not in CORE:
            deferred.append({"collection":name,"units":meta["unitCount"],"notes":meta["footnoteCount"],"reason":"Requires validated original work, canonical anchors and source edition review."})
            continue
        path=args.review/f"{name}.review.json.gz"
        raw=path.read_bytes()
        if sha(raw)!=meta["reviewSha256"]:raise ValueError(f"Review file hash mismatch: {name}")
        d=read(path);work=CORE[name];src=d["source"]["sha256"]
        refhash=quran["source_sha256"] if name=="quran" else core["input_sha256"][work]
        if src!=refhash or d["state"]!="unreviewed":raise ValueError(f"Crosswalk input mismatch: {name}")
        chapter_by_id={c["id"]:c for c in d["chapters"]}
        book_by_chapter={}
        entries=[]
        for u in d["units"]:
            key=(work,u["bookKey"],u["chapter"],u["unitNumber"])
            row=crosswalk[key];used.add(key)
            if row["footnote_count"]!=len(u["footnotes"]):raise ValueError(f"Footnote count changed: {key}")
            current=book_by_chapter.setdefault(u["chapterId"],row["book"])
            if current!=row["book"]:raise ValueError(f"Crosswalk chapter points to several books: {key}")
            ns=[]
            for f in u["footnotes"]:
                md=f["sourceMetadata"]
                sources=md.get("sources",[])
                if not isinstance(sources,list) or not all(isinstance(x,str) and x.strip() for x in sources):raise ValueError(f"Invalid note sources: {f['id']}")
                ns.append({
                    "id":f["id"],"ordinal":f["position"],"label":md.get("label") or None,
                    "title":md.get("title") or None,"anchor":md.get("anchor") or None,
                    "suppliedId":md.get("id") or None,"type":f["type"],"body":f["body"],"sources":sources,
                })
            entries.append({
                "sourceUnitKey":u["id"],"sourceChapterKey":u["chapterId"],"unitNumber":u["unitNumber"],
                "sourceRef":u["ref"],"body":u["body"],"alignmentState":"review",
                "proposal":{"status":row["status"],"nativeOsisIds":row["native_osis_ids"],
                            "reviewGroup":row.get("review_group"),"rightsReview":row["rights_review"]},
                "notes":ns,
            })
        chapters=[]
        for c in d["chapters"]:
            # A supplied chapter heading is editorial source metadata. Only
            # transfer existing strings; never expand a boolean Bismillah flag.
            heading=c["sourceMetadata"].get("superscription")
            if not isinstance(heading,str) or not heading.strip():heading=None
            chapters.append({"sourceChapterKey":c["id"],"sourceBookKey":book_by_chapter[c["id"]],
                             "chapterNumber":c["chapter"],"label":f"{c['bookTitle']} {c['chapter']}",
                             "heading":heading})
        plan={"editionSlug":"dxt-2026","editionTitle":"DrashX Translation (DXT 2026)","work":work,
              "license":"public-domain","rightsReviewed":False,"published":False,
              "sourceSha256":src,"sourceUrl":"https://www.drashx.com/legal/attributions",
              "attribution":"DrashX Translation 2026. Owner-declared public domain; source rights and alignment under review.",
              "expectedChapters":len(chapters),"expectedUnits":len(entries),
              "expectedFootnotes":sum(len(x["notes"]) for x in entries),"chapters":chapters,"units":entries}
        assert len(entries)==meta["unitCount"] and plan["expectedFootnotes"]==meta["footnoteCount"]
        dest=args.output/f"{work}.draft.json.gz"
        dest.write_bytes(gzip.compress(json.dumps(plan,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
        plans.append({"work":work,"units":len(entries),"notes":plan["expectedFootnotes"],"chapters":len(chapters),"sha256":sha(dest.read_bytes())})
    if used!=set(crosswalk):raise ValueError("Crosswalk rows were not consumed exactly")
    result={"state":"unreviewed","plans":plans,"deferred":deferred,"units":sum(p["units"] for p in plans),"notes":sum(p["notes"] for p in plans)}
    (args.output/"manifest.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,indent=2))
if __name__=="__main__":main()
