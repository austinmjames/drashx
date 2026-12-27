#!/usr/bin/env python3
"""Local exact bundle test: pass the same collection=path.gz inputs as importer."""
import sys
import gzip
import json
import tempfile
import subprocess
import importlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
normalizer=importlib.import_module("normalize-dxt-bundles")
arguments=sys.argv[1:]
if not arguments:raise SystemExit("Pass authorized local collection=path.gz inputs")
with tempfile.TemporaryDirectory() as folder:
    root=Path(folder)
    for destination in [root/"first",root/"second"]:
        subprocess.check_call([sys.executable,str(Path(__file__).with_name("normalize-dxt-bundles.py")),"--output",str(destination),*arguments],stdout=subprocess.DEVNULL)
    a=json.loads((root/"first/manifest.json").read_text())
    b=json.loads((root/"second/manifest.json").read_text())
    assert a==b
    for argument in arguments:
        collection,path=argument.split("=",1)
        d=json.load(gzip.open(path,"rt"))
        n=json.load(gzip.open(root/"first"/f"{collection}.review.json.gz","rt"))
        assert n["state"]==n["rightsState"]=="unreviewed"
        uv,cv=iter(n["units"]),iter(n["chapters"])
        for outer,wrapper,c in normalizer.raw_chapters(d):
            x=next(cv)
            assert x["sourceMetadata"]==normalizer.metadata_except(c,{"verses"})
            assert x["outerBookMetadata"]==outer and x["sourceFileMetadata"]==wrapper
            for v in c["verses"]:
                y=next(uv)
                reconstructed={**y["sourceMetadata"],"translation":y["body"],"footnotes":[{**f["sourceMetadata"],"type":f["type"],f["sourceBodyField"]:f["body"]} for f in y["footnotes"]]}
                assert reconstructed==v and not y["canonicalAnchors"] and y["alignmentState"]=="unreviewed"
        assert next(uv,None) is None and next(cv,None) is None
    print(f"PASS: exact deterministic review files, {len(a['collections'])} collections, {a['units']} units, {a['footnotes']} notes, every source unit/footnote round-trips")
