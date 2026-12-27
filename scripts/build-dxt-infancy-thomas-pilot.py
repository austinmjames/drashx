#!/usr/bin/env python3
"""Map DXT chapter-units to Tischendorf's CC0-transcribed Greek A witness."""
import argparse, gzip, hashlib, json, re
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--review",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    raw=a.source.read_bytes()
    sha=hashlib.sha256(raw).hexdigest()
    if sha!="b94b00c1121dcdfc1df6f650748daec55e24e571b38d03c0686b20a83a07d49c":
        raise ValueError("Unexpected witness revision")
    parts=re.split(r"(?m)^C(?:aput|apit) ([IVXΧ]+)\.[ \t]*$",raw.decode("utf-8"))
    expected="I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX".split()
    if [s.replace("Χ","X") for s in parts[1::2]]!=expected:
        raise ValueError("Unexpected Greek A chapter headings")
    chapters={i:" ".join(t.split()) for i,t in enumerate(parts[2::2],1)}
    dxt=json.load(gzip.open(a.review,"rt"))
    units={}
    for u in dxt["units"]:
        if u["bookKey"]!="infancy-gospel-of-thomas":continue
        match=re.fullmatch(r"Infancy Gospel of Thomas Ch\. (\d+)",u["ref"])
        if not match:raise ValueError("Unrecognized source citation")
        n=int(match[1])
        if n in units:raise ValueError("Duplicate source citation")
        units[n]=u
    if set(units)!=set(chapters) or not all(chapters.values()):raise ValueError("Reference sets differ")
    out={"state":"original-source-pilot","source":"https://github.com/mrgreekgeek/Greek-Infancy-Gospel-of-Thomas/tree/8b141992d992999ede4c4aa5174c374ef597e230","attribution":"Constantin von Tischendorf, Evangelia Apocrypha (1853), Evangelium Thomae Graece A; CC0 digitization by MrGreekGeek. Internal section numbers remain intact.","license":"cc0-1.0","language":"grc","originalSha256":sha,"chapterCount":19,"unitCount":19,"sourceHeadingMetadata":parts[0].strip(),"verses":[],"sourceMapping":[]}
    for n in range(1,20):
        u=units[n];key=f"InfGosThom.{n}.1"
        out["verses"].append({"osisId":key,"chapter":n,"number":1,"original":chapters[n],"translation":u["body"],"omittedInBase":False})
        out["sourceMapping"].append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[key],"state":"reference-match-review","notes":len(u["footnotes"])})
    out["footnoteCount"]=sum(x["notes"] for x in out["sourceMapping"])
    a.output.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
    print("Infancy Gospel of Thomas",out["unitCount"],out["footnoteCount"],"chapter-reference candidates; text intact")
if __name__=="__main__":
    main()
