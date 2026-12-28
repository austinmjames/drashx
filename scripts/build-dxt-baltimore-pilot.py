#!/usr/bin/env python3
"""Match Baltimore Catechism #2 (1885) question numbers to DXT."""
import argparse, gzip, hashlib, json, re
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--review",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    raw=a.source.read_bytes();sha=hashlib.sha256(raw).hexdigest()
    if sha!="f5bf72c0fc3d7eea179026f195afc1bd5348167f4e56ced13ea4b5c9ceecb482":
        raise ValueError("Unexpected Project Gutenberg witness")
    s=raw.decode("utf-8-sig").replace("\r\n","\n")
    s=s[:s.index("\nMORNING PRAYERS",s.index("421. Q."))]
    lessons=list(re.finditer(r"(?m)^LESSON [A-Z-]+\s*$",s))
    if len(lessons)!=37:raise ValueError("Unexpected lesson count")
    native={}; headings={}
    for ch,m in enumerate(lessons,1):
        end=lessons[ch].start() if ch<len(lessons) else len(s)
        segment=s[m.end():end]
        questions=list(re.finditer(r"(?m)^(\d+)\. Q\.\s*",segment))
        headings[str(ch)]={"heading":m[0].strip(),"subtitle":segment[:questions[0].start()].strip()}
        for vn,q in enumerate(questions,1):
            end=questions[vn].start() if vn<len(questions) else len(segment)
            text=segment[q.start():end].strip()
            if len(re.findall(r"(?m)^A\.",text))!=1:raise ValueError("Expected one answer")
            number=int(q[1])
            if number in native:raise ValueError("Duplicate question")
            native[number]=(ch,vn," ".join(text.split()))
    d=json.load(gzip.open(a.review,"rt"));units={u["sourceMetadata"]["question"]:u for u in d["units"]}
    if list(native)!=list(range(1,422)) or set(units)!=set(native):raise ValueError("Question references differ")
    out={"state":"original-source-pilot","source":"https://www.gutenberg.org/ebooks/14552","attribution":"A Catechism of Christian Doctrine No. 2, prepared by order of Third Plenary Council of Baltimore (1885 imprimatur), Project Gutenberg #14552, produced by Dennis McCarthy. Public domain in USA; Q&A text only, excluding supplementary prayers/hymns.","license":"public-domain","language":"en","originalSha256":sha,"chapterCount":37,"unitCount":421,"sourceHeadingMetadata":headings,"verses":[],"sourceMapping":[]}
    for n,(ch,vn,text) in native.items():
        u=units[n]
        if (u["chapter"],u["unitNumber"])!=(ch,vn) or u["sourceMetadata"]["baseRefs"]["source_question"]!=n:raise ValueError("Lesson or citation mismatch")
        key=f"BaltCat2.{ch}.{vn}"
        out["verses"].append({"osisId":key,"chapter":ch,"number":vn,"original":text,"translation":u["body"],"omittedInBase":False})
        out["sourceMapping"].append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[key],"state":"reference-match-review","notes":len(u["footnotes"])})
    out["footnoteCount"]=sum(x["notes"] for x in out["sourceMapping"])
    a.output.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
    print(out["unitCount"], "exact question and lesson references;",out["footnoteCount"],"DXT footnotes; historical source text preserved")
if __name__=="__main__":
    main()
