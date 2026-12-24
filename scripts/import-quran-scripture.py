#!/usr/bin/env python3
"""Generate exact offline catalog files from pinned Cairo TEI and ClearQuran sources."""
import argparse, importlib.util, json, pathlib, re, zipfile, hashlib
from io import BytesIO
from datetime import datetime, timezone
root=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("cairo",root/"scripts/prepare-quran-cairo-import.py")
cairo=importlib.util.module_from_spec(spec); spec.loader.exec_module(cairo)
p=argparse.ArgumentParser(); p.add_argument("--cairo-tei",required=True); p.add_argument("--english-zip",required=True); p.add_argument("--titles-epub",required=True); args=p.parse_args()
counts,ar=cairo.cairo_words(cairo.base.checked(args.cairo_tei,cairo.CAIRO_SHA))
metadata=cairo.titles(cairo.base.checked(args.titles_epub,cairo.TITLES_EPUB_SHA),counts)
with zipfile.ZipFile(BytesIO(cairo.base.checked(args.english_zip,cairo.base.ENGLISH_ZIP_SHA))) as z:
    raw=z.read(cairo.base.ENGLISH_MEMBER)
assert cairo.base.digest(raw)==cairo.base.ENGLISH_SHA
en,notice=cairo.base.numbered(raw)
assert list(ar)==list(en)
for texts,expected in [(ar,"2a49fd2d39b5ed443b9a90f9fefc4532741de9a0d4ae3f61732cabe7dc8d1514"),(en,"f03cbe524605a6a810ffb0854f2e868e09f6bbf3196e477e4bf0eab585b678de")]:
    assert hashlib.sha256("\n".join(f"{s}|{a}|{t}" for (s,a),t in texts.items()).encode()).hexdigest()==expected
original={"license":"cc-by-sa-4.0","attribution":cairo.AR_NOTICE,"sourceUrl":"https://github.com/telota/corpus-coranicum-tei","editable":False}
translation={"license":"cc-by-nd-4.0","attribution":"Translation by Talal Itani, ClearQuran.com, Allah Edition, October 9, 2026. CC BY-ND 4.0.\n"+notice,"sourceUrl":"https://clearquran.com/download/","editable":False}
books=re.findall(r'\["(S\d{3})", "([^"]+)", "([^"]+)"\]',(root/"data/scripture-collections.ts").read_text())
assert len(books)==114
texts=root/"data/texts"; (texts/"quran").mkdir(exist_ok=True)
def dump(path,data): path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
catalog=json.loads((texts/"catalog.json").read_text()); manifest=json.loads((texts/"manifest.json").read_text())
catalog["books"]=[b for b in catalog["books"] if b["work"]!="quran"]; catalog["works"]=[w for w in catalog.get("works",[]) if w["slug"]!="quran"]
manifest["works"]=[w for w in manifest["works"] if w["slug"]!="quran"]
work={"slug":"quran","title":"Quran · Cairo 1924","languageCode":"ar","direction":"rtl",**original,"baseTranslation":{"slug":"clearquran-allah-2026","title":"ClearQuran (Allah Edition, 2026)","languageCode":"en",**translation},"books":[]}
catalog["works"].append({"slug":"quran","original":original,"translation":translation})
for s,(osis,slug,title) in enumerate(books,1):
    file=f"quran/{slug}.json"; work["books"].append({"file":file})
    b={"osis":osis,"slug":slug,"title":title,"abbreviation":osis,"sortOrder":s}
    dump(texts/file,{**b,"verses":[{"osisId":f"{osis}.{s}.{a}","chapter":s,"number":a,"original":ar[s,a],"omittedInBase":False,"translation":en[s,a]} for a in range(1,counts[s]+1)]})
    catalog["books"].append({**b,"work":"quran","direction":"rtl","languageCode":"ar","translationTitle":work["baseTranslation"]["title"],"license":original["license"],"attribution":original["attribution"],"editable":False,"translationLicense":translation["license"],"translationAttribution":translation["attribution"],"translationEditable":False,"chapters":[s],"verses":counts[s]})
manifest["works"].append(work)
dump(texts/"manifest.json",manifest);dump(texts/"catalog.json",catalog)
print("Validated and wrote 114 surahs / 6236 ayahs, exact legacy-record hash both editions.")
