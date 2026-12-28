#!/usr/bin/env python3
"""Build a private Genesis sample; original edition and all notes remain immutable."""
import argparse, collections, gzip, hashlib, json, re
from pathlib import Path

# Editorial distinctions by stable supplied note ID, not broad topic alone.
# The remaining Hebrew idiom notes have substantive contextual, literary,
# religious, or cultural content beyond a wording decision.
LEXICAL_FOOTNOTES = set("""
gen-1-6-fn2 gen-1-17-fn2 gen-2-1-fn1 gen-2-12-fn1 gen-2-21-fn1
gen-3-5-fn1 gen-3-8-fn1 gen-3-16-fn1 gen-4-1-fn1 gen-4-20-fn1
gen-4-22-fn1 gen-6-3-fn2 gen-6-4-fn1 gen-7-2-fn2 gen-9-20-fn1
gen-10-5-fn1 gen-10-9-fn1 gen-11-1-fn1 gen-13-2-fn1 gen-14-1-fn1
gen-15-2-fn1 gen-15-8-fn1 gen-17-1-fn1 gen-22-14-fn1 gen-23-6-fn1
gen-31-42-fn1 gen-32-10-fn1 gen-32-28-fn1 gen-32-30-fn1
gen-35-2-fn1 gen-36-24-fn1 gen-37-3-fn1 gen-39-20-fn1 gen-41-38-fn1
gen-41-43-fn1 gen-42-9-fn1
""".split())
CONTEXTUAL_VARIANTS = set("""
gen-1-5-fn2 gen-1-12-fn1 gen-1-31-fn1 gen-37-28-fn1 gen-47-28-fn1
""".split())
# Some rabbinic material is explicitly about choosing wording or grammar,
# rather than interpretation independently of what wording is selected.
RABBINIC_FOOTNOTES = set("""
gen-15-6-fn2 gen-21-9-fn1 gen-31-53-fn1 gen-49-10-fn1
""".split())

# Four mixed notes contain separable translation-specific sentences and
# independent contextual observations. Preserve both fragments verbatim.
SPLIT_NOTES={
    "gen-1-2-fn2":(" 'God' is capitalized here", "commentary-first"),
    "gen-1-26-fn1":(" 'God' stays capitalized", "commentary-first"),
    "gen-4-1-fn1":(" The name Cain (Kayin)", "footnote-first"),
    "gen-35-2-fn1":(" The paired acts of washing", "footnote-first"),
}

def placement(n):
    k=n["sourceMetadata"]["id"];t=n["type"]
    if t=="textual-mt-lxx":return "footnote","textual-witness-comparison"
    if t=="variant-reading" and k not in CONTEXTUAL_VARIANTS:return "footnote","wording-numbering-or-textual-choice"
    if k in LEXICAL_FOOTNOTES or k in RABBINIC_FOOTNOTES:return "footnote","explicit-translation-choice-or-lexical-explanation"
    return "commentary","contextual-literary-historical-or-religious-explanation"

def note_body(n, fragment=None):
    m=n["sourceMetadata"]
    return (n["body"] if fragment is None else fragment)+("\nSources: "+"; ".join(m["sources"])+"." if m.get("sources") else "")

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--review",type=Path,required=True);ap.add_argument("--draft",type=Path,required=True)
    ap.add_argument("--native",type=Path,required=True);ap.add_argument("--output",type=Path,required=True)
    a=ap.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    d=json.load(gzip.open(a.review,"rt"));source=[u for u in d["units"] if u["bookKey"]=="genesis"]
    cross={u["sourceUnitKey"]:u["proposal"] for u in json.load(gzip.open(a.draft,"rt"))["units"] if u["sourceRef"].startswith("Genesis ")}
    native={u["osisId"]:u for u in json.load(open(a.native))["verses"]}
    if len(source)!=1533 or len(cross)!=1533:raise ValueError("Genesis not complete")
    notes=[n for u in source for n in u["footnotes"]]
    keys={n["sourceMetadata"]["id"] for n in notes}
    if len(keys)!=460 or not (LEXICAL_FOOTNOTES|CONTEXTUAL_VARIANTS|RABBINIC_FOOTNOTES)<=keys:raise ValueError("Unexpected source notes")
    book={"id":1,"title":"Genesis","osis":"Gen","chapterCount":50,"sort":1,"work":1,"language":"he"}
    chapters={};classified=[];counts=collections.Counter();native_used=set();seq=0
    for u in source:
        ref=u["ref"];ch=u["chapter"];vn=u["unitNumber"]
        cp=cross[u["id"]]
        if cp["status"]!="reference-match" or len(cp["nativeOsisIds"])!=1:raise ValueError("Unresolved original")
        osis=cp["nativeOsisIds"][0];base=native[osis]
        if osis in native_used:raise ValueError("Duplicate original")
        native_used.add(osis)
        verse={"label":str(vn),"reference":f"{ch}:{vn}","original":base["original"],"translation":u["body"],"notes":[],"footnotes":[]}
        markers=collections.defaultdict(list)
        for n in u["footnotes"]:
            m=n["sourceMetadata"];kind,reason=placement(n)
            split=SPLIT_NOTES.get(m["id"])
            if split:
                boundary,order=split
                assert n["body"].count(boundary)==1
                first,rest=n["body"].split(boundary,1)
                second=boundary.lstrip()+rest
                assert first+" "+second==n["body"]
                fragments=[("commentary",first),("footnote",second)] if order=="commentary-first" else [("footnote",first),("commentary",second)]
                reason="mixed-note-split-at-sentence-boundary"
                kind="split"
            else:fragments=[(kind,n["body"])]
            classified.append({"ref":ref,"nativeOsisId":osis,"sourceUnitKey":u["id"],"sourceNote":n,"placement":kind,"reason":reason,"fragments":[{"placement":k,"body":v} for k,v in fragments]})
            for destination,fragment in fragments:
                seq+=1;counts[destination]+=1
                if destination=="commentary":
                    verse["notes"].append({"id":seq,"kind":"commentary","title":m["title"],"lemma":None,"body":note_body(n,fragment),"commentary_footnotes":[]})
                else:
                    k=len(verse["footnotes"])+1
                    anchor=m.get("anchor","");where=u["body"].find(anchor) if anchor else -1
                    if where>=0 and u["body"].count(anchor)==1:place=where+len(anchor)
                    else:place=len(u["body"]);counts["verseEndFallback"]+=1
                    markers[place].append(f"{{{{fn:{k}}}}}")
                    verse["footnotes"].append({"sort_order":k,"body":m["title"]+". "+note_body(n,fragment)})
        for pos,marks in sorted(markers.items(),reverse=True):
            verse["translation"]=verse["translation"][:pos]+"".join(marks)+verse["translation"][pos:]
        assert re.sub(r"\{\{fn:\d+\}\}","",verse["translation"])==u["body"]
        chapters.setdefault(ch,{"book":book,"number":ch,"verses":[]})["verses"].append(verse)
    assert len(native_used)==len(native)==1533 and len(chapters)==50 and counts["commentary"]+counts["footnote"]==460+len(SPLIT_NOTES) and len(classified)==460
    data={"title":"Genesis • A DrashX Study Edition","notices":[],"matter":[],"namedTranslationCredits":["DrashX Translation (DXT), 2026. Owner-declared public domain; supplied commentary and notes are draft editorial material."],"chapters":list(chapters.values()),"projectIntros":[{"title":"About this sample","body":"This sample pairs the Hebrew text of Genesis with the DrashX Translation (DXT, 2026). Contextual, historical, cultural and interpretive notes from the supplied translation have been organized as commentary; wording-specific notes remain attached to the text. The notes preserve their supplied source citations and represent an editorial sample, not a completed scholarly verification."}]}
    (a.output/"genesis-export.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    (a.output/"genesis-sample-review.json").write_text(json.dumps({"state":"private-editorial-sample","originalEditionSha256":d["source"]["sha256"],"counts":dict(counts),"notes":classified},ensure_ascii=False,indent=2)+"\n")
    print("50 chapters, 1533 verses,",dict(counts),"all 460 notes accounted for, all DXT wording unchanged")
if __name__=="__main__":main()
