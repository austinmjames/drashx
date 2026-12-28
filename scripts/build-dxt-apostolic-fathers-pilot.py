#!/usr/bin/env python3
"""Create a draft reference crosswalk to Lake's corrected Open Apostolic Fathers.

Reference matches alone do not establish translation fidelity or publication
rights. Keep CC BY-SA source witnesses distinct from the owner's DXT. Preserve
Latin-only and unpaired witnesses and withhold ambiguous subgroup matches.
"""
import argparse, collections, gzip, hashlib, json, re, subprocess
from pathlib import Path

REVISION="a07f9207902d2a7a88aa3e7c8fb3671d7ef6f0ff"
ROOT="https://github.com/jtauber/apostolic-fathers/tree/"+REVISION
FILES={
    "1-clement":"001-i_clement.txt","barnabas":"012-barnabas.txt",
    "shepherd-of-hermas":"013-shepherd.txt","ignatius-ephesians":"003-ignatius-ephesians.txt",
    "ignatius-magnesians":"004-ignatius-magnesians.txt","ignatius-trallians":"005-ignatius-trallians.txt",
    "ignatius-romans":"006-ignatius-romans.txt","ignatius-philadelphians":"007-ignatius-philadelphians.txt",
    "ignatius-smyrnaeans":"008-ignatius-smyrnaeans.txt","ignatius-polycarp":"009-ignatius-polycarp.txt",
}
def digest(raw):return hashlib.sha256(raw).hexdigest()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ("source","review","output"):p.add_argument("--"+key,type=Path,required=True)
    a=p.parse_args()
    assert subprocess.check_output(["git","-C",str(a.source),"rev-parse","HEAD"],text=True).strip()==REVISION
    assert "Creative Commons Attribution-ShareAlike 4.0 International License" in (a.source/"README.md").read_text()
    review=json.load(gzip.open(a.review,"rt"))
    assert review["collection"]=="apostolic-fathers" and review["unitCount"]==1517 and review["footnoteCount"]==508
    native={}; group_native=collections.defaultdict(list); supplemental=[]
    for book,name in FILES.items():
        raw=(a.source/"texts"/name).read_bytes()
        for line in raw.decode().splitlines():
            if not line.strip():continue
            ref,body=line.split(" ",1)
            if not re.fullmatch(r"\d+(?:\.\d+){1,2}",ref) or (book=="shepherd-of-hermas" and ref.endswith(".0")):
                supplemental.append({"bookKey":book,"sourceReference":ref,"body":body,"sourcePath":name})
                continue
            if not body.strip():raise ValueError(f"Missing source text {book} {ref}")
            id=book+":"+ref
            assert id not in native
            language="grc" if re.search(r"[\u0370-\u03ff\u1f00-\u1fff]",body) else "la"
            native[id]={"id":id,"bookKey":book,"sourceReference":ref,"body":body,"language":language,
                        "sourcePath":"texts/"+name,"sourceSha256":digest(raw)}
            group_native[(book,ref.rsplit(".",1)[0])].append(id)
    group_dxt=collections.defaultdict(list); candidates={}
    for u in review["units"]:
        book=u["bookKey"]
        ref=u["ref"].rsplit(" ",1)[-1]
        if book=="shepherd-of-hermas":
            match=re.fullmatch(r"(\d+)\.(\d+):(\d+)",ref)
            assert match,ref
            n,subsection,unit=map(int,match.groups())
            kind={"HermVis":"vision","HermMand":"mandate","HermSim":"similitude"}[u["ref"].split(" ")[0]]
            outer=n+{"vision":0,"mandate":5,"similitude":17}[kind]
            # Vision 5 source labels the single section 1, whereas DXT
            # repeats the division number as the subsection address.
            assert outer==u["chapter"]
            if outer==5:
                assert subsection==5
                subsection=1
            ref=f"{outer}.{subsection}.{unit}"
        else:
            ref=ref.replace(":",".")
            if book.startswith("ignatius-") and ref=="0.0":ref="0.1"
        group=(book,ref.rsplit(".",1)[0])
        group_dxt[group].append(u["id"])
        candidates[u["id"]]=ref
    mismatches={g:(len(ids),len(group_native.get(g,[]))) for g,ids in group_dxt.items() if len(ids)!=len(group_native.get(g,[]))}
    mappings=[]; counts=collections.Counter()
    for u in review["units"]:
        book=u["bookKey"]; ref=candidates[u["id"]]; group=(book,ref.rsplit(".",1)[0]);id=book+":"+ref
        m={"sourceUnitKey":u["id"],"sourceRef":u["ref"],"notes":len(u["footnotes"]),"nativeOsisIds":[],"state":"reference-match-review"}
        if group==("1-clement","8"):
            # The DXT divides Lake 8.2 into the oath introduction and quoted
            # saying. Subsequent section numbers are shifted by one.
            dxt_section=int(ref.rsplit(".",1)[1]);source_section={1:1,2:2,3:2,4:3,5:4,6:5}[dxt_section]
            m["nativeOsisIds"]=[f"1-clement:8.{source_section}"]
            m["reviewIssue"]="Explicit split of Lake 8.2; review exact word-span anchors within the shared witness."
            m["state"]="split-reference-review"
        elif group in mismatches:
            m["state"]="manual-segmentation-review"
            m["candidateGroupIds"]=group_native.get(group,[])
            m["reviewIssue"]=f"DXT has {mismatches[group][0]} units; Lake has {mismatches[group][1]}. Do not assume matching section labels."
        elif id in native:
            m["nativeOsisIds"]=[id]
            if native[id]["language"]=="la":
                m["reviewIssue"]="Lake uses a Latin witness for this unit; do not label it Greek."
                m["state"]="latin-witness-review"
        else:
            m["state"]="unmatched-reference-review"
        assert all(n in native for n in m["nativeOsisIds"])
        counts[m["state"]]+=1;mappings.append(m)
    out={"state":"original-source-pilot","source":ROOT,"license":"CC BY-SA 4.0",
         "attribution":"James Tauber and Seumas Macdonald, Open Apostolic Fathers (2019), corrected Kirsopp Lake Greek edition (1912–1913), Zenodo 10.5281/zenodo.2555673; CC BY-SA 4.0. Latin witnesses identified separately.",
         "sourceUnitCount":len(native),"dxtUnitCount":len(mappings),"dxtFootnoteCount":sum(m["notes"] for m in mappings),
         "mappingCounts":dict(counts),"witnessUnits":list(native.values()),"supplementalWitnesses":supplemental,"sourceMapping":mappings}
    assert out["dxtUnitCount"]==1517 and out["dxtFootnoteCount"]==508 and len({m["sourceUnitKey"] for m in mappings})==1517
    a.output.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
    print(json.dumps({"dxtUnits":len(mappings),"witnessUnits":len(native),"counts":dict(counts),"mismatchGroups":[[b,g,*v] for (b,g),v in mismatches.items()]},indent=2))
if __name__=="__main__":main()
