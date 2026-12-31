#!/usr/bin/env python3
"""Fail-closed structural verification for AUS-145 research only. Not semantic or rights clearance."""
import argparse
import copy
import hashlib
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "docs" / "research"
PREFIX = "ginza-lidzbarski-1925"
BOOKS = [("right", i) for i in range(1, 19)] + [("left", i) for i in range(1, 4)]
BOOK_STARTS = [3, 31, 63, 142, 149, 205, 213, 220, 223, 239, 250, 269, 283, 288, 295, 380, 399, 407, 423, 453, 505]
SECTIONS = {"R02": 4, "R05": 5, "R09": 2, "R12": 7, "R15": 20, "R16": 11,
            "R17": 2, "L01": 4, "L02": 28, "L03": 62}
PRINTED_PAGES = list(range(3, 420)) + list(range(423, 597))


def require(cond, label):
    if not cond:
        raise ValueError(label)


def read(name):
    return json.loads((ROOT / f"{PREFIX}-{name}.json").read_text())


def validate(packet, page_rows, sections):
    require(packet["ticket"] == "AUS-145", "wrong ticket")
    require(packet["schemaVersion"] == "0.1.0", "unexpected schema")
    require(packet["edition"]["publicationYear"] == 1925, "wrong historical edition")
    require(packet["edition"]["language"] == "de", "wrong source language")
    require(packet["edition"]["sourceTitlePage"] == {"scanA": 6, "verifiedPrintedYear": 1925}, "missing title proof")
    require(packet["ingestApproved"] is False, "packet cannot authorize ingestion")
    for k in ("fullTextComplete", "nativeTextComplete", "canonicalVerseMappingComplete"):
        require(packet["scope"][k] is False, f"unexpected completion claim {k}")
    sources = packet["edition"]["sources"]
    require([s["id"] for s in sources] == ["scanA", "scanB"], "source order/identity")
    expected = [("efb60244341d8b715108c2a1684a5b402941ad95faf5d6f42a83933ba769fdeb", 655, 19926385),
                ("b9846639255b49e1896973e7fecea462b12bb04f90c070b9082d410faaa98f09", 635, 39126947)]
    require([(s["sha256"], s["pdfPages"], s["bytes"]) for s in sources] == expected, "source fingerprint drift")
    require("NoC-NC" in json.dumps(packet["rightsHolds"]), "rights hold missing")
    require([r["printedPage"] for r in page_rows] == PRINTED_PAGES, "missing, repeated or misordered printed page")
    by_page = {r["printedPage"]: r for r in page_rows}
    by_b = {}
    for p in page_rows:
        n = p["printedPage"]
        expected_a = n + 21 + (4 if n >= 588 else 0)
        expected_b = None if n == 23 else n + (16 if n <= 22 else 15)
        require(p["scanA"] == expected_a and p["scanB"] == expected_b, f"wrong PDF locator p{n}")
        require((p.get("scanADuplicate") == expected_a + 4) if 584 <= n <= 587 else "scanADuplicate" not in p,
                f"duplicate handling p{n}")
        idx = sum(s <= n for s in BOOK_STARTS) - 1
        require((p["part"], p["book"]) == BOOKS[idx], f"wrong book p{n}")
        if expected_b is None:
            require(p["samePageOcrWordJaccard"] is None and p["status"] == "missing_in_scanB", "missing p23 handling")
        else:
            require(0.35 <= p["samePageOcrWordJaccard"] <= 1 and p["status"] == "ocr_correspondence_candidate",
                    f"unreviewed page mismatch {n}")
            by_b[expected_b] = p
    require(len(by_b) == 590 and len(page_rows) == 591, "coverage drift")
    records = packet["records"]
    require([(r["part"], r["book"]) for r in records] == BOOKS, "21 distinct ordered books required")
    require(len({r["id"] for r in records}) == len(records), "duplicate excerpt ID")
    for idx, r in enumerate(records):
        require(r["ingestApproved"] is False and r["independentReviewComplete"] is False, "approval drift")
        require(r["nativeText"] is None and r["verseNumber"] is None, "invented native text or verse ID")
        require(r["bothScansVisuallyChecked"] is True, "missing visual evidence")
        require(r["translationMethod"] == "independent English rendering of 1925 German intermediary", "translation provenance drift")
        require(r["germanExcerpt"].strip() and r["englishDraft"].strip() and r["editorialNote"].strip(), "empty excerpt")
        require(r["bookHeading"]["printedPage"] == BOOK_STARTS[idx], "wrong book start")
        for loc in (r["bookHeading"], r["firstTranslatedText"], r["excerptLocator"]):
            p = by_page[loc["printedPage"]]
            require((p["part"], p["book"]) == (r["part"], r["book"]), "locator crosses book")
            require((loc["scanA"], loc["scanB"]) == (p["scanA"], p["scanB"]), "locator/page map disagreement")
        require(r["bookHeading"]["printedPage"] <= r["firstTranslatedText"]["printedPage"] <= r["excerptLocator"]["printedPage"],
                "incorrect translated-text start")
        line = r["excerptLocator"]["printedGermanLines"]
        require(len(line) == 2 and 1 <= line[0] <= line[1] <= 45, "bad printed line range")
    require(packet["scope"]["excerptCount"] == 21 and packet["scope"]["pageMapCount"] == 591, "count mismatch")
    require(len(sections) == 145 and Counter(s["bookKey"] for s in sections) == SECTIONS, "section count mismatch")
    require(len({s["id"] for s in sections}) == 145, "duplicate section IDs")
    for key, count in SECTIONS.items():
        rows = [s for s in sections if s["bookKey"] == key]
        require([s["section"] for s in rows] == list(range(1, count + 1)), f"nonconsecutive section {key}")
        anchors = [(s["printedPage"], s["scanBHeadingY"]) for s in rows]
        require(anchors == sorted(set(anchors)), f"section order or duplicate start {key}")
        for s in rows:
            require(s["ingestApproved"] is False and s["nativeVerseNumber"] is None, "section ingestion or verse ID")
            require(s["headingVisuallyReadInScanA"] is True and s["headingVisuallyReadInScanB"] is True, "section not visually verified")
            p = by_b[s["scanB"]]
            require(p["printedPage"] == s["printedPage"] and p["scanA"] == s["scanA"], "section page mismatch")
            require(p["part"][0].upper() + f"{p['book']:02d}" == key, "section belongs to wrong book")
            require(s["germanHeading"].endswith(" Stück."), "missing explicit printed section heading")
    return len(records), len(page_rows), len(sections)


def negative_tests(packet, pages, sections):
    mutations = [
        ("ingest flag", lambda a, p, s: a.update(ingestApproved=True)),
        ("false native witness", lambda a, p, s: a["records"][0].update(nativeText="fabricated")),
        ("verse ID", lambda a, p, s: a["records"][0].update(verseNumber=1)),
        ("removed page", lambda a, p, s: p.pop(20)),
        ("duplicate page", lambda a, p, s: p.insert(50, p[50])),
        ("false missing scan", lambda a, p, s: p[20].update(scanB=39)),
        ("wrong excerpt", lambda a, p, s: a["records"][0]["excerptLocator"].update(scanA=27)),
        ("wrong source SHA", lambda a, p, s: a["edition"]["sources"][0].update(sha256="0"*64)),
        ("removed section", lambda a, p, s: s.pop(0)),
        ("bad section number", lambda a, p, s: s[0].update(section=2)),
        ("bad section page", lambda a, p, s: s[0].update(scanB=47)),
        ("unapproved section", lambda a, p, s: s[0].update(ingestApproved=True)),
    ]
    for name, mutate in mutations:
        a, p, s = copy.deepcopy((packet, pages, sections))
        mutate(a, p, s)
        try:
            validate(a, p, s)
        except ValueError:
            continue
        raise ValueError(f"negative case escaped: {name}")
    return len(mutations)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scan-a", type=Path)
    parser.add_argument("--scan-b", type=Path)
    ns = parser.parse_args()
    data, pages, sections = read("audit"), read("page-map"), read("section-map")
    counts = validate(data, pages, sections)
    negative = negative_tests(data, pages, sections)
    require(bool(ns.scan_a) == bool(ns.scan_b), "supply both source PDFs or neither")
    if ns.scan_a:
        for source, path in zip(data["edition"]["sources"], [ns.scan_a, ns.scan_b]):
            require(path.stat().st_size == source["bytes"], "source length mismatch")
            require(hashlib.sha256(path.read_bytes()).hexdigest() == source["sha256"], "source hash mismatch")
        print("Both local source PDF hashes and sizes PASS.")
    print(f"Research-only structural PASS: {counts[0]} book excerpts, {counts[1]} printed pages, {counts[2]} section anchors; {negative} negative cases rejected. No ingest clearance.")


if __name__ == "__main__":
    main()
