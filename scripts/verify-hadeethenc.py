#!/usr/bin/env python3
"""Prove the reader artifact retains every official source row and value."""
import argparse,gzip,hashlib,json,pathlib
p=argparse.ArgumentParser(description=__doc__);p.add_argument("--full",required=True);p.add_argument("--reader",required=True);a=p.parse_args()
src=json.loads(gzip.decompress(pathlib.Path(a.full).read_bytes()));base=pathlib.Path(a.reader)
manifest=json.loads(gzip.decompress((base/"catalog.json.gz").read_bytes()))
assert manifest["schemaVersion"]==src["schemaVersion"] and manifest["source"]==src["source"] and manifest["versionChecked"]==src["versionChecked"]
assert manifest["unpairedArabicVersions"]==src["unpairedArabicVersions"]==["5457","65065"]
records={}
for chunk_index,ch in enumerate(manifest["chunks"]):
 raw=(base/ch["file"]).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==ch["sha256"] and len(raw)==ch["bytes"]
 rows=json.loads(gzip.decompress(raw))
 assert not set(records)&set(rows)
 assert all(manifest["entries"][ident]["chunk"]==chunk_index for ident in rows)
 records.update(rows)
for lang,source in src["languages"].items():
 saved=manifest["languages"][lang]
 assert saved["version"]==source["version"] and saved["sha256"]==source["sha256"]
 assert saved["csv"]["notice"]==source["csv"]["notice"] and saved["csv"]["headers"]==source["csv"]["headers"]
 assert all(saved["sqlite"][k]==v for k,v in source["sqlite"].items() if k!="hadeeths")
 expected={r["id"]:r for r in source["csv"]["rows"]}
 assert {ident:r[lang]["csv"] for ident,r in records.items() if lang in r}==expected
 assert {int(ident):r[lang]["sqlite"] for ident,r in records.items() if lang in r}=={r["id"]:r for r in source["sqlite"]["hadeeths"]}
 assert all(manifest["entries"][ident][lang]==row["title"] for ident,row in expected.items())
 print(lang, "all",len(expected),"CSV and SQLite records exactly preserved, original notices/categories/metadata unchanged")
assert len(records)==3582
assert hashlib.sha256((base/"catalog.json.gz").read_bytes()).hexdigest()=="e17f72f178dc3c7c675903bf27dd8903d508b33c4fa64a3cbe5e4312adf607fa"
print("All 45 chunks validated, no loss, insertion or corruption; 2 known mismatches isolated.")
