#!/usr/bin/env python3
"""Generate private Brenton Greek source/reference candidates. Exact address
matches are not a claim that this witness agrees with modern critical editions."""
import argparse
import gzip
import hashlib
import json
import re
import zipfile
from pathlib import Path

SOURCES={
 "1-maccabees":("52-1MA","1Macc","1 Maccabees"),
 "2-maccabees":("53-2MA","2Macc","2 Maccabees"),
 "wisdom-of-solomon":("45-WIS","Wis","Wisdom of Solomon"),
 "baruch":("47-BAR","Bar","Baruch"),
 "letter-of-jeremiah":("48-LJE","EpJer","Letter of Jeremiah"),
 "susanna":("50-SUS","Sus","Susanna"),
 "bel-and-the-dragon":("51-BEL","Bel","Bel and the Dragon"),
 "1-esdras":("54-1ES","1Esd","1 Esdras"),
 "prayer-of-manasseh":("55-MAN","PrMan","Prayer of Manasseh"),
}
EXPECTED="a3c01a5facdc49ae7d10663919c3f9207062a0d7b0b77338e80885ba26163576"
def parse(text):
    chapter=0; current=None; out={}
    for line in text.splitlines():
        if not line.strip():continue
        m=re.fullmatch(r"\\c (\d+)\s*",line)
        if m:chapter=int(m[1]);current=None;continue
        m=re.fullmatch(r"\\v (\d+) (.+)",line)
        if m:
            current=(chapter,int(m[1]))
            if chapter<1 or current in out:raise ValueError("Invalid native verse")
            out[current]=m[2].strip();continue
        if re.fullmatch(r"\\(?:id|h|toc1|toc2|toc3|mt1)(?: .*)?",line):continue
        if line.strip()=="\\p":continue
        if line.startswith("\\p "):
            assert current in out
            out[current]+="\n"+line[3:].strip();continue
        raise ValueError(f"Unexpected USFM marker: {line.split()[0]!r}")
    if any(not text.strip() or "\\" in text for text in out.values()):raise ValueError("Invalid source body")
    return out

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--zip",type=Path,required=True);p.add_argument("--review",type=Path,required=True);p.add_argument("--output",type=Path,required=True)
    a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    if hashlib.sha256(a.zip.read_bytes()).hexdigest()!=EXPECTED:raise ValueError("Source checksum mismatch")
    review=json.load(gzip.open(a.review,"rt"))
    total=0;notes=0
    with zipfile.ZipFile(a.zip) as z:
      for slug,(name,osis,title) in SOURCES.items():
        source=z.read(name+"grcbrent.usfm");native=parse(source.decode("utf-8-sig"))
        dxt={(u["chapter"],u["unitNumber"]):u for u in review["units"] if u["bookKey"]==slug}
        if set(native)!=set(dxt):raise ValueError(f"Reference mismatch: {slug}")
        verses=[];mapping=[]
        for (c,n),original in sorted(native.items()):
            unit=dxt[c,n];ref=f"{osis}.{c}.{n}"
            verses.append({"osisId":ref,"chapter":c,"number":n,"original":original,"translation":unit["body"],"omittedInBase":False})
            mapping.append({"sourceUnitKey":unit["id"],"sourceRef":unit["ref"],"nativeOsisIds":[ref],"state":"reference-match-review","notes":len(unit["footnotes"])})
        out={"state":"original-source-pilot","collection":"jewish-apocrypha","slug":slug,"osis":osis,"title":title,"language":"grc","direction":"ltr",
             "license":"public-domain","source":"https://ebible.org/details.php?id=grcbrent","attribution":"Sir Lancelot C. L. Brenton, Greek Septuagint with Apocrypha, 1851. Digitized Greek text from eBible.org, public domain; edition stamp 2026-12-19. This is Brenton's witness, not a modern critical edition.",
             "sourceArchiveSha256":EXPECTED,"sourceFileSha256":hashlib.sha256(source).hexdigest(),"chapterCount":len({c for c,n in native}),"unitCount":len(verses),"footnoteCount":sum(x["notes"] for x in mapping),"verses":verses,"sourceMapping":mapping}
        (a.output/(slug+".json.gz")).write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
        total+=len(verses);notes+=out["footnoteCount"];print(slug,len(verses),out["footnoteCount"])
    print("Total",total,"candidate source references",notes,"edition notes")
if __name__=="__main__":main()
