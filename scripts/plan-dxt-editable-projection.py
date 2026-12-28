#!/usr/bin/env python3
"""Identify lossless canonical compatibility candidates, never publish a base.

A source-first edition can preserve variants, split verses, and spans; the
legacy verse editor cannot safely pretend these are a one-to-one base. For
now only complete bijective book candidates qualify for additional review.
All DXT rights and project editability decisions remain separate gates.
"""
import argparse, collections, gzip, hashlib, json
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ("root","core","quran","output"):p.add_argument("--"+key,type=Path,required=True)
    a=p.parse_args()
    rows=collections.defaultdict(list)
    for src in (a.core,a.quran):
        d=json.load(gzip.open(src,"rt"));assert d["purpose"].startswith("reference audit")
        for r in d["rows"]:rows[(r["collection"],r["book"])].append(r)
    results=[];used=set();candidate_units=0
    for work in ("tanakh","nt","book-of-mormon","quran"):
        for f in sorted((a.root/"data"/"texts"/work).glob("*.json")):
            raw=f.read_bytes();book=json.loads(raw);key=(work,book["slug"]);matches=rows[key];used.add(key)
            canonical={v["osisId"]:v for v in book["verses"]}
            assert len(canonical)==len(book["verses"])
            targets=collections.Counter(n for r in matches for n in r["native_osis_ids"])
            reasons=[]
            if set(targets)!=set(canonical):reasons.append("incomplete-canonical-coverage")
            if any(n!=1 for n in targets.values()) or any(len(r["native_osis_ids"])!=1 for r in matches):reasons.append("non-bijective-source-units")
            if any(r["status"]!="reference-match" for r in matches):reasons.append("source-alignment-review")
            if any(r["rights_review"]=="hold-modern-edition-review" for r in matches):reasons.append("modern-source-rights-review")
            if any(v.get("omittedInBase") for v in canonical.values()):reasons.append("omitted-original-witness")
            candidate=not reasons
            if candidate:candidate_units+=len(matches)
            # Existing editable work registry has only the two Bible
            # translations switched on. Do not imply Quran or BOM activation.
            current_editor_supported=work in ("tanakh","nt")
            results.append({"work":work,"book":book["slug"],"canonicalSha256":hashlib.sha256(raw).hexdigest(),
                            "sourceUnits":len(matches),"nativeUnits":len(canonical),"footnotes":sum(r["footnote_count"] for r in matches),
                            "losslessCandidate":candidate,"currentEditorSupported":current_editor_supported,
                            "rightsReviewed":False,"publishEligible":False,"blockingReasons":reasons,
                            "mapping":[{"sourceUnitId":r["source_unit_id"],"nativeOsisId":r["native_osis_ids"][0]} for r in matches] if candidate else []})
    assert used==set(rows)
    counts=collections.Counter((r["work"],r["losslessCandidate"]) for r in results)
    out={"state":"reference-review-only","rightsReviewed":False,"publishEligible":False,
         "canonicalBookCount":len(results),"losslessCandidateBooks":sum(r["losslessCandidate"] for r in results),
         "losslessCandidateUnits":candidate_units,"books":results}
    a.output.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
    print(json.dumps({"books":len(results),"candidateUnits":candidate_units,
                      "counts":{f"{w}:{'candidate' if c else 'blocked'}":n for (w,c),n in counts.items()}},indent=2))
if __name__=="__main__":main()
