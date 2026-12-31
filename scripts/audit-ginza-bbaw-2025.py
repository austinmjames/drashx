#!/usr/bin/env python3
"""AUS-145: metadata-only TEI audit, never downloads, emits text or approves ingestion.

The source is a separate CC-BY 4.0 candidate, not the 1925 PD base. Use only the
exact audited public files, no raw data is committed. This checks structural
page and chapter locators, not semantic translation or manuscript alignment.
"""
import argparse
import collections
import copy
import hashlib
import json
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

N = "{http://www.tei-c.org/ns/1.0}"
XML_ID = "{http://www.w3.org/XML/1998/namespace}id"
ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "docs/research"
OUT = BASE / "ginza-bbaw-2025-structure-audit.json"
HISTORICAL = BASE / "ginza-lidzbarski-1925-section-map.json"
RENDER = BASE / "ginza-bbaw-2025-render-audit.json"
FINGERPRINTS = {
    "index.html": "75e4af9be10640bc9e6b0f05dd0f698202c2ae76513d14dbbcbdeefde8683193",
    "ginza_smala_manuscripts.xml": "0180790d10dc3d7eb540e7f39efcbe80c7c0f553b5be4040214e0fa90ef9c1fd",
    "ginza_smala_translation_de.xml": "8863069699171efd25ba5caaf957805995e0a65105b2bf66d209e3cb7390b17a",
    "ginza_smala_about_de.xml": "b01a7b41a0202f8f5706159d55a854a09adc0de35815842c6f4676a3ecb0b550",
    "utils.contentloader.js": "19a776991795a28c80ca2da7e522ef9b423d638b416a514f16eb963181eaf043",
    "pages.docs.data.parsers.js": "4edf4675d2d684f033da025a4d609d7f04227e96320cdf7cc294f860d38b84a4",
    "pages.docs.ui.converttomandaic.js": "0cc0002fdc492e3c7f5f700e66a6af56b6003dc4c6843570a9b9f744c738754a",
    "utils.js": "826a00293dfa21b6625aca6e8aad5e8b9258393a9361a7507bf9ee6e1ed8e1cb",
    "pages.docs.ui.page.js": "d2c85a568338bbb93c449fb90f4825211ffa5a2d7819a9005f9063f9bc53a7dd",
    "pages.docs.ui.js": "60c78bd7688647abe49ce84bb4a4cced1104457239317777989c6c4f5583bc4b",
}
REPO_HASHES = {
    "ginza_smala_manuscripts.xml": "a621a2782e0605081b207539c4136b4fcecfa089ddabd21267c822e5d79cf80a",
    "ginza_smala_translation_de.xml": "4df357dc17d5d897804ff16ecb0c80bdf1f890d115e95e3e14396272d55fa4db",
    "pages.docs.data.parsers.js": "da3260c61f670530afc8f74e0323b1347341fe9dc53e60f3ad4b06f696eea9eb",
    "pages.docs.ui.page.js": "d4a5c6edd10324ef737d6daad4969bc544a2af3852b25c14cfd38b4880fd69e1",
}
COUNTS = {"1": 4, "2": 28, "3": 62}


def require(cond, message):
    if not cond:
        raise ValueError(message)


def local_tag(element):
    return element.tag.removeprefix(N)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def secure_parse(path):
    data = path.read_bytes()
    require(b"<!DOCTYPE" not in data.upper() and b"<!ENTITY" not in data.upper(), "external entity/DTD denied")
    parsed = ET.fromstring(data)
    require(parsed.tag == N + "TEI", "expected TEI root")
    return parsed


def main_stream(el):
    """Prototype projection ONLY. Keep TEI markup for real import; do not return this in JSON."""
    if el.tag in (N + "rdg", N + "note"):
        return ""
    if el.tag == N + "app":
        lems = el.findall(N + "lem")
        require(len(lems) == 1, "each apparatus must specify exactly one lemma")
        return main_stream(lems[0])
    return (el.text or "") + "".join(main_stream(child) + (child.tail or "") for child in el)


def analyse(root, native):
    body = root.find(".//" + N + "body")
    require(body is not None, "missing TEI body")
    pages, chapters, events = {}, {}, []
    book_counts = collections.defaultdict(collections.Counter)
    anomalies, colophon = [], []
    witness_rows = [{"sourceId": w.get(XML_ID), "siglum": w.findtext(N + "idno")} for w in root.iter(N + "witness")]
    witness_ids = {w["sourceId"] for w in witness_rows}
    current_page, current_line, ordinal, plain_counter = None, None, 0, 0
    app_serial = 0
    cause_counts = collections.Counter()
    app_types = collections.Counter()
    nested_main_marker_count = 0

    def walk(el, book=None, chapter=None, ancestors=(), path=(), app_scope=()):
        nonlocal current_page,current_line,ordinal,plain_counter,app_serial,nested_main_marker_count
        tag = local_tag(el)
        if tag == "div":
            if el.get("type") == "book":
                book, chapter = el.get("n"), None
            elif el.get("type") == "chapter":
                chapter = el.get("n")
        if tag in {"pb", "lb", "p", "app", "lem", "rdg"}:
            book_counts[str(book)][tag] += 1
        if tag == "pb":
            require("rdg" not in ancestors and current_page != el.get("n"), "unexpected variant/duplicate pb")
            current_page = int(el.get("n"))
            require(current_page not in pages, "duplicate page")
            current_line,ordinal,plain_counter = None,0,0
            pages[current_page] = {"bookAtPageBreak":book,"markers":[]}
        if tag == "lb":
            require(current_page is not None, "line before first page")
            require("rdg" not in ancestors, "line break inside variant; requires explicit handling")
            ordinal += 1
            explicit = el.get("n")
            if explicit:
                current_line = explicit
            else:
                plain_counter += 1
                current_line = str(plain_counter)
            page = pages[current_page]
            marker = {"key":current_line,"ordinal":ordinal,"book":book,"chapter":chapter,"explicit":bool(explicit),
                      "parent":ancestors[-1] if ancestors else None}
            page["markers"].append(marker)
            if native and marker["parent"] != "p":
                nested_main_marker_count += 1
                events.append({"page":current_page,"lineKey":current_line,"parent":marker["parent"]})
            if book=="Kolophon":
                colophon.append((current_page,current_line))
            if chapter is not None:
                key=(book,chapter)
                if key not in chapters:
                    chapters[key]={"firstPage":current_page,"firstLineKey":current_line,"firstOrdinal":ordinal,"lastPage":current_page,"lastLineKey":current_line}
                else:
                    chapters[key]["lastPage"] = current_page
                    chapters[key]["lastLineKey"] = current_line
        if tag == "app":
            app_serial += 1
            app_scope=(*app_scope,app_serial)
            typ=el.get("type") or "(absent)"
            app_types[typ] += 1
            require(len(el.findall(N+"lem"))==1, "missing or multiple lemmas")
        if tag in {"lem","rdg"}:
            unknown=[ref for ref in el.get("wit","").split() if ref.lstrip("#") not in witness_ids]
            cause=el.get("cause")
            if tag=="rdg":cause_counts[cause or "(absent)"] += 1
            if unknown or (cause in {"transpostition","âddition","noValue"}):
                anomalies.append({"page":current_page,"lineKey":current_line,"apparatusOrdinalPath":list(app_scope),
                                  "elementPath":list(path),"tag":tag,"undeclaredWitnessRefs":unknown,
                                  "causeAsPublished":cause,"disposition":"hold_individual_reading_pending_source_review"})
        for i,child in enumerate(el):
            walk(child,book,chapter,(*ancestors,tag),(*path,i),app_scope)

    walk(body)
    require(list(pages)==list(range(1,139)), "expected exact 138 page marker sequence")
    for p,v in pages.items():
        require(len({m["key"] for m in v["markers"]}) == len(v["markers"]), f"duplicate candidate line key p{p}")
    tags=collections.Counter(local_tag(el) for el in body.iter())
    char_summary=None
    if native:
        raw=main_stream(body)
        raw=unicodedata.normalize("NFC",raw)
        chars=collections.Counter(c for c in raw if not c.isspace())
        char_summary={
            "nativeMandaicBlockCodepoints":sum(n for c,n in chars.items() if 0x0840<=ord(c)<=0x085f),
            "latinAlphabetCharacters":sum(n for c,n in chars.items() if c.isalpha() and "LATIN" in unicodedata.name(c,"")),
            "nonAsciiAndPunctuationCodepointCounts":[{"codepoint":f"U+{ord(c):04X}","name":unicodedata.name(c,"UNNAMED"),"count":n} for c,n in sorted(chars.items(),key=lambda cn:ord(cn[0])) if not c.isalpha() or ord(c)>127],
            "limitation":"Character counts of local lemma-only projection, whitespace excluded; not embedded original text or transliteration."
        }
    return {"pages":pages,"chapters":chapters,"bookCounts":{k:dict(v) for k,v in book_counts.items()},
            "tags":dict(tags),"witnesses":witness_rows,"appTypes":dict(app_types),
            "readingCauses":dict(cause_counts),"anomalies":anomalies,"nestedLineMarkers":events,
            "nestedLineMarkerCount":nested_main_marker_count,"colophon":colophon,"characterSummary":char_summary}


def build(source_dir):
    for name,sha in FINGERPRINTS.items():
        require(digest(source_dir/name)==sha, f"source fingerprint mismatch: {name}")
    html=(source_dir/"index.html").read_text()
    require("Alle Seiteninhalte unterliegen der" in html and "creativecommons.org/licenses/by/4.0" in html, "site-wide CC BY declaration not found")
    loader=(source_dir/"utils.contentloader.js").read_text()
    require("ginza_smala_manuscripts" in loader and "ginza_smala_translation_de" in loader and "./data/" in loader, "official data loader scope missing")
    n_root=secure_parse(source_dir/"ginza_smala_manuscripts.xml")
    d_root=secure_parse(source_dir/"ginza_smala_translation_de.xml")
    n,d=analyse(n_root,True),analyse(d_root,False)
    history={s["id"]:s for s in json.loads(HISTORICAL.read_text()) if s["bookKey"].startswith("L")}
    page_rows=[]
    for p in range(1,139):
        a,b=n["pages"][p],d["pages"][p]
        nk=[m["key"] for m in a["markers"]];dk=[m["key"] for m in b["markers"]]
        abooks=list(dict.fromkeys(m["book"] for m in a["markers"]));bbooks=list(dict.fromkeys(m["book"] for m in b["markers"]))
        flags=[]
        if nk!=dk:flags.append("raw_line_key_mismatch")
        if a["bookAtPageBreak"]!=b["bookAtPageBreak"] or abooks!=bbooks:flags.append("book_boundary_mismatch")
        if len(abooks)>1 or len(bbooks)>1:flags.append("mixed_book_or_colophon_page")
        if "Kolophon" in abooks or "Kolophon" in bbooks:flags.append("colophon_separate")
        if any(m["explicit"] for m in a["markers"]+b["markers"]):flags.append("explicit_suffixed_line_keys")
        if any(e["page"]==p for e in n["nestedLineMarkers"]):flags.append("nested_native_line_marker")
        page_rows.append({"page":p,"nativeBookAtBreak":a["bookAtPageBreak"],"germanBookAtBreak":b["bookAtPageBreak"],
                          "nativeBooks":abooks,"germanBooks":bbooks,"nativeRawLineCount":len(nk),"germanRawLineCount":len(dk),
                          "nativeOnlyRawKeys":[x for x in nk if x not in dk],"germanOnlyRawKeys":[x for x in dk if x not in nk],
                          "nativeExplicitLineKeys":[m["key"] for m in a["markers"] if m["explicit"]],
                          "germanExplicitLineKeys":[m["key"] for m in b["markers"] if m["explicit"]],
                          "flags":flags,"alignmentApproved":False})
    chapter_rows=[]
    for (book,chapter),loc in d["chapters"].items():
        hid=f"ginza-lidzbarski-1925:L{int(book):02d}:section-{int(chapter):02d}"
        require(hid in history,"missing historical section candidate")
        hist=history[hid];p=loc["firstPage"]
        native_markers=n["pages"][p]["markers"]
        matches=[m for m in native_markers if m["key"]==loc["firstLineKey"]]
        require(len(matches)<=1,"ambiguous native line key")
        candidate=matches[0] if matches else None
        chapter_rows.append({"leftBook":int(book),"germanChapter":int(chapter),**loc,
                             "nativeSamePageKeyCandidate":None if not candidate else {"page":p,"lineKey":candidate["key"],"rawOrdinal":candidate["ordinal"],"xmlBook":candidate["book"]},
                             "historicalHeadingCandidate":{"id":hid,"printedPage":hist["printedPage"],"scanA":hist["scanA"],"scanB":hist["scanB"]},
                             "mappingBasis":"equal section order and matching page/line marker candidate only; not translated-text or canonical equivalence",
                             "flags":page_rows[p-1]["flags"],"alignmentApproved":False,"ingestApproved":False})
    file_records=[]
    for name,sha in FINGERPRINTS.items():
        path="" if name=="index.html" else ("data/" if name.endswith(".xml") else "scripts/")
        url="https://ginza.bbaw.de/"+(path+name if name!="index.html" else "")
        file_records.append({"file":name,"url":url,"sha256":sha,"bytes":(source_dir/name).stat().st_size,
                             "githubSnapshotSHA256":REPO_HASHES.get(name,sha),
                             "matchesGithubSnapshot":REPO_HASHES.get(name,sha)==sha})
    return {"schemaVersion":"0.1.0","ticket":"AUS-145","researchOnly":True,"ingestApproved":False,
        "edition":{"title":"Ginzā Rabbā [Digitale Edition]","editor":"Bogdan Burtea","publisher":"Berlin-Brandenburg Academy of Sciences and Humanities","year":2025,"part":"left_only",
                   "publicSource":"https://ginza.bbaw.de/","siteRightsStatement":"CC BY 4.0, site-wide declaration on publisher's live homepage",
                   "licenseURL":"https://creativecommons.org/licenses/by/4.0/",
                   "licenseScope":"Explicit site-wide declaration and exact public XML files loaded by publisher's application. TEI does not carry a per-file availability/licence statement. Confirm attribution/third-party exceptions and product usage before any ingestion.",
                   "copyrightStatus":"licensed_attribution_candidate_not_public_domain",
                   "repo":"https://github.com/telota/ginza_digitale_edition","repoSHA":"5d18715d4f46f976cadbe8cdf613458a5f86140d",
                   "repoLicense":"MIT software; not the evidence for data license","retrievedDate":"2026-12-31",
                   "nativeRepresentation":"Latin-based transliteration, not manuscript facsimile or native-script source; published app has a separate software conversion.",
                   "editionAbout":"Publisher's edition notes describe manuscript A (BnF Code Sabéen 1) as base and other witnesses as variants; source may prefer non-A readings. German translation targets same lines where feasible."},
        "files":file_records,"nativeStructure":{"tags":n["tags"],"books":n["bookCounts"],"witnesses":n["witnesses"],
                                           "apparatusTypes":n["appTypes"],"readingCauses":n["readingCauses"],
                                           "nestedLineMarkers":n["nestedLineMarkers"],"anomalousReadings":n["anomalies"],
                                           "characterSummary":n["characterSummary"],"colophonMarkerCount":len(n["colophon"])},
        "germanStructure":{"tags":d["tags"],"books":d["bookCounts"],"colophonMarkerCount":len(d["colophon"])},
        "pageMarkers":page_rows,"chapterCandidates":chapter_rows,
        "held":["no native-script source verified","no semantic line/chapter correspondence approved","no modern edition text copied into DrashX","not full Right Ginza","colophon separate","independent review and production rights/attribution/RTL QA outstanding"]}


def validate(data):
    require(data["schemaVersion"]=="0.1.0" and data["ticket"]=="AUS-145","wrong schema")
    require(data["researchOnly"] is True and data["ingestApproved"] is False,"cannot approve intake")
    require(data["edition"]["part"]=="left_only" and data["edition"]["copyrightStatus"]=="licensed_attribution_candidate_not_public_domain","edition identity drift")
    require({r["file"]:r["sha256"] for r in data["files"]}==FINGERPRINTS,"source hash drift")
    require(sum(not r["matchesGithubSnapshot"] for r in data["files"])==4,"repository/live differences lost")
    require(data["nativeStructure"]["tags"]["app"]==10780 and data["nativeStructure"]["tags"]["rdg"]==17201,"apparatus counts drift")
    require(len(data["nativeStructure"]["witnesses"])==13,"witness count drift")
    require(data["nativeStructure"]["tags"]["lem"]==10780,"lemma count drift")
    require(len(data["nativeStructure"]["nestedLineMarkers"])==5,"nested marker count drift")
    rows=data["pageMarkers"];require([r["page"] for r in rows]==list(range(1,139)),"page sequence missing or duplicate")
    require(all(r["alignmentApproved"] is False for r in rows),"page alignment cannot be auto-approved")
    require(sum(r["nativeRawLineCount"] for r in rows)==3383 and sum(r["germanRawLineCount"] for r in rows)==3380,"raw marker totals drift")
    require(all(bool(r["nativeRawLineCount"]!=r["germanRawLineCount"] or r["nativeOnlyRawKeys"] or r["germanOnlyRawKeys"]) == ("raw_line_key_mismatch" in r["flags"]) for r in rows),"marker mismatch flags drift")
    require(data["nativeStructure"]["colophonMarkerCount"]==48 and data["germanStructure"]["colophonMarkerCount"]==48,"colophon marker counts drift")
    require([r["page"] for r in rows if "raw_line_key_mismatch" in r["flags"]]==[34,61,108],"raw mismatch pages changed")
    require([r["page"] for r in rows if "book_boundary_mismatch" in r["flags"]]==[37,38,74],"book boundary mismatch lost")
    require(rows[116]["nativeExplicitLineKeys"]==rows[116]["germanExplicitLineKeys"]==["6"+c for c in "abcdefghijkl"],"p117 suffixed line loss")
    require("colophon_separate" in rows[136]["flags"] and "colophon_separate" in rows[137]["flags"],"colophon mixed with text")
    anomalies=data["nativeStructure"]["anomalousReadings"]
    require(sum(bool(x["undeclaredWitnessRefs"]) for x in anomalies)==9,"unresolved witness record count")
    require(all(x["disposition"]=="hold_individual_reading_pending_source_review" for x in anomalies),"anomaly incorrectly cleared")
    require({x["causeAsPublished"] for x in anomalies}>={"transpostition","âddition","noValue"},"cause anomalies lost")
    ch=data["chapterCandidates"]
    require(len(ch)==94 and len({(x["leftBook"],x["germanChapter"]) for x in ch})==94,"chapter anchors incomplete")
    require(collections.Counter(str(x["leftBook"]) for x in ch)==COUNTS,"chapter counts drift")
    require(all(x["alignmentApproved"] is False and x["ingestApproved"] is False for x in ch),"chapter auto-approved")
    require(all(x["historicalHeadingCandidate"]["id"]==f"ginza-lidzbarski-1925:L{x['leftBook']:02d}:section-{x['germanChapter']:02d}" for x in ch),"historic heading order mapping drift")
    historical={s["id"]:s for s in json.loads(HISTORICAL.read_text()) if s["bookKey"].startswith("L")}
    for x in ch:
        require(1<=x["firstPage"]<=x["lastPage"]<=137,"chapter page range crosses colophon")
        require(x["firstLineKey"] and x["lastLineKey"],"missing chapter line key")
        require(x["flags"]==rows[x["firstPage"]-1]["flags"],"chapter flags drift")
        h=x["historicalHeadingCandidate"]
        require(all(h[k]==historical[h["id"]][k] for k in ("printedPage","scanA","scanB")),"historical locator drift")
    def no_body_text(value):
        if isinstance(value,dict):
            for k,v in value.items():
                require(k not in ("germanText","nativeText","englishText","verseText","lemmas","readings","bodyText","translationText","teiBody"),"text field in metadata-only packet")
                no_body_text(v)
        elif isinstance(value,list):
            for v in value:no_body_text(v)
    no_body_text(data)


def fixture_tests():
    # Synthetic tokens only; nested apparatus, variant and editorial note must not leak.
    el=ET.fromstring(f'<p xmlns="{N[1:-1]}">alpha <app><lem>beta <app><lem>gamma</lem><rdg>VARIANT2</rdg></app></lem><rdg>VARIANT1</rdg></app> delta<note>EDITOR</note> epsilon</p>')
    actual=" ".join(main_stream(el).split())
    require(actual=="alpha beta gamma delta epsilon","variant or note projection leak")
    for bad in [f'<app xmlns="{N[1:-1]}"><rdg>v</rdg></app>',f'<app xmlns="{N[1:-1]}"><lem>a</lem><lem>b</lem></app>']:
        try:main_stream(ET.fromstring(bad))
        except ValueError:continue
        raise ValueError("ambiguous lemma accepted")
    # Generic itertext is specifically not a manuscript edition.
    require("VARIANT1" in "".join(el.itertext()),"fixture failed to exercise generic projection")


def negative_tests(data):
    cases=[
        ("approval",lambda x:x.update(ingestApproved=True)),
        ("wrong scope",lambda x:x["edition"].update(part="full_ginza")),
        ("false PD",lambda x:x["edition"].update(copyrightStatus="public_domain")),
        ("changed source",lambda x:x["files"][1].update(sha256="0"*64)),
        ("missing page",lambda x:x["pageMarkers"].pop(22)),
        ("deleted suffix",lambda x:x["pageMarkers"][116]["nativeExplicitLineKeys"].pop()),
        ("cleared mismatch",lambda x:x["pageMarkers"][33].update(flags=[])),
        ("wrong line count",lambda x:x["pageMarkers"][0].update(nativeRawLineCount=999)),
        ("cleared witness",lambda x:x["nativeStructure"]["anomalousReadings"][2].update(undeclaredWitnessRefs=[])),
        ("merged colophon",lambda x:x["pageMarkers"][137].update(flags=[])),
        ("chapter approval",lambda x:x["chapterCandidates"][0].update(alignmentApproved=True)),
        ("wrong historical page",lambda x:x["chapterCandidates"][0]["historicalHeadingCandidate"].update(printedPage=999)),
        ("wrong manuscript count",lambda x:x["nativeStructure"]["tags"].update(app=10781)),
        ("raw text leak",lambda x:x["chapterCandidates"][0].update(nativeText="synthetic")),
    ]
    for name,mutation in cases:
        changed=copy.deepcopy(data)
        mutation(changed)
        try:validate(changed)
        except ValueError:continue
        raise ValueError("negative test not rejected: "+name)
    return len(cases)

def validate_render(render, structure):
    require(render["researchOnly"] is True and render["ingestApproved"] is False,"render gate drift")
    require(all(FINGERPRINTS[k]==v for k,v in render["sourceHashes"].items()) and len(render["sourceHashes"])==5,"render fingerprint mismatch")
    pages=render["rows"]
    require([r["page"] for r in pages]==list(range(1,139)),"render page sequence")
    require(sum(r["nativeRenderedCount"] for r in pages)==render["nativeRenderedCount"]==3382,"native rendered total")
    require(sum(r["germanRenderedCount"] for r in pages)==render["germanRenderedCount"]==3380,"German rendered total")
    gaps=[(r["page"],r["onlyNative"],r["onlyGerman"]) for r in pages if r["onlyNative"] or r["onlyGerman"]]
    require(gaps==[(61,["25"],[]),(108,["24"],[])],"source renderer key gap drift")
    for r,raw in zip(pages,structure["pageMarkers"]):
        require(r["nativeRenderedCount"]==raw["nativeRawLineCount"]-(1 if r["page"]==34 else 0),"unexpected raw/render native marker difference")
        require(r["germanRenderedCount"]==raw["germanRawLineCount"],"unexpected German raw/render marker difference")
    require(render["nativeBlankMarkers"]==[{"page":34,"rawOrdinal":17,"lineKey":"17","parent":"p"}],"p34 blank marker drift")
    require(render["p117SuffixLineKeys"]==["6"+c for c in "abcdefghijkl"],"renderer suffix gap")
    by_ch={(r["book"],r["chapter"]):r for r in render["chapterAnchors"]}
    require(len(by_ch)==len(render["chapterAnchors"])==94,"renderer chapter duplication/missing")
    for c in structure["chapterCandidates"]:
        key=(c["leftBook"],c["germanChapter"])
        r=by_ch[key];p=c["firstPage"];first=c["firstLineKey"]
        if p==117 and first=="6a":after=6
        elif p==117 and first=="7":after="6l"
        else:after=int(first)-1
        require(r["page"]==p and r["afterLine"]==after,"chapter start marker mismatch")
    require(render["syntheticConverterExamples"][0]["output"]=="ࡀࡁࡂࡃ ࡖ ࡔ ࡈ ࡑ ࡇ","synthetic converter drift")
    require([example["output"] for example in render["syntheticConverterExamples"][2:]]==["[ab]","ā","ū","ḥ","ȧ"],"unmapped glyph risk lost")

def render_negative_tests(render, structure):
    cases=[
        ("render approval",lambda r:r.update(ingestApproved=True)),
        ("missing gap",lambda r:r["rows"][60].update(onlyNative=[])),
        ("removed suffix",lambda r:r["p117SuffixLineKeys"].pop()),
        ("incorrect marker",lambda r:next(x for x in r["chapterAnchors"] if x["book"]==3 and x["chapter"]==38).update(afterLine=6)),
        ("removed raw blank",lambda r:r["nativeBlankMarkers"].pop()),
        ("duplicate chapter",lambda r:r["chapterAnchors"].append(r["chapterAnchors"][0]))
    ]
    for name,mutate in cases:
        r=copy.deepcopy(render)
        mutate(r)
        try:validate_render(r,structure)
        except ValueError:continue
        raise ValueError("negative renderer test not rejected: "+name)
    return len(cases)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir",type=Path,help="local exact publisher files; omit to verify committed metadata only")
    parser.add_argument("--write",action="store_true",help="write metadata JSON from audited local source components (never text)")
    args=parser.parse_args()
    fixture_tests()
    require(not args.write or args.source_dir is not None,"--write requires --source-dir")
    if args.source_dir:
        generated=build(args.source_dir)
        validate(generated)
        if args.write:
            OUT.write_text(json.dumps(generated,ensure_ascii=False,indent=2)+"\n")
        else:
            require(generated==json.loads(OUT.read_text()),"metadata drift from exact public source")
    else:
        validate(json.loads(OUT.read_text()))
    structure=json.loads(OUT.read_text());render=json.loads(RENDER.read_text())
    validate_render(render,structure)
    negatives=negative_tests(structure)+render_negative_tests(render,structure)
    print(f"Metadata-only structural PASS: 138 pages, 94 chapters, 13 witnesses, 10780 lemma/app, 17201 variants, {negatives} negative cases; no ingestion or alignment approval.")

if __name__=="__main__":
    main()
