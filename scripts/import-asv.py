#!/usr/bin/env python3
"""Compile the pinned public-domain ASV into exact DrashX book/OSIS keys."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re
import unicodedata
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE_SHA = "7102251c55f754e4799c5803bce501b0877e632508e0ac684822e5800ca1f7be"
TEXT_SHA = "8924ef74086d572425b1e335f531c7c529a561969e5c851e456b84c2ce6ad858"
MAP_SHA = "003981c7f43c69b73b60d40a3f35f72e7ee017a686a6fb206f19a1b721157541"
VPL_NAME = "eng-asv_vpl.txt"
VPL_SIZE = 4_450_459
CODES = dict(zip(
    "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SOL ISA JER LAM EZE DAN HOS JOE AMO OBA JON MIC NAH HAB ZEP HAG ZEC MAL MAT MAR LUK JOH ACT ROM 1CO 2CO GAL EPH PHI COL 1TH 2TH 1TI 2TI TIT PHM HEB JAM 1PE 2PE 1JO 2JO 3JO JUD REV".split(),
    "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split(),
    strict=True,
))
VRS_CODES = CODES | {"SNG": "Song", "EZK": "Ezek", "JOL": "Joel", "NAM": "Nah"}
VPL_MARK = re.compile(r"([A-Z0-9]{3}) ([1-9][0-9]*):([1-9][0-9]*) (.*)")
VRS_MARK = re.compile(
    r"([A-Z0-9]{3}) (\d+):(\d+)(?:-(\d+))? = ([A-Z0-9]{3}) (\d+):(\d+)(?:-(\d+))?"
)
# These ASV lines combine multiple original anchors or differ in a boundary that
# the general English mapping does not resolve. Do not guess which clause to show.
AMBIGUOUS = {
    ("Num", 26, 1), ("1Sam", 20, 42), ("1Kgs", 18, 33), ("1Kgs", 18, 34),
    ("1Kgs", 22, 43), ("1Chr", 12, 4), ("Isa", 64, 1), ("Ps", 13, 5), ("Ps", 13, 6),
}


def check_sha(data: bytes, expected: str, label: str) -> None:
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"{label} differs from the reviewed source checksum")


def read_source(path: Path) -> dict[tuple[str, int, int], str]:
    if path.stat().st_size != 4_333_692:
        raise ValueError("Unexpected archive size")
    check_sha(path.read_bytes(), ARCHIVE_SHA, "ASV archive")
    with ZipFile(path) as archive:
        members = [entry for entry in archive.infolist() if entry.filename == VPL_NAME]
        if len(members) != 1 or members[0].file_size != VPL_SIZE:
            raise ValueError("Missing, duplicate, or oversized VPL member")
        raw = archive.read(members[0])  # Never execute its SQL or unpack other entries.
    check_sha(raw, TEXT_SHA, "ASV VPL text")
    rows = {}
    for n, line in enumerate(raw.decode("utf-8").split("\n"), 1):
        if not line and n == 31_103:
            continue
        match = VPL_MARK.fullmatch(line)
        if not match:
            raise ValueError(f"Malformed VPL line {n}")
        code, chapter, verse, body = match.groups()
        key = (CODES[code], int(chapter), int(verse))
        if key in rows or len(body) > 4_000 or any(
            ch in "<>&" or unicodedata.category(ch)[0] == "C" for ch in body
        ):
            raise ValueError(f"Duplicate key or unsafe plain text on VPL line {n}")
        rows[key] = body.strip()
    if len(rows) != 31_102:
        raise ValueError("Unexpected verse count")
    return rows


def read_mapping(path: Path) -> dict[tuple[str, int, int], tuple[int, int]]:
    raw = path.read_bytes()
    check_sha(raw, MAP_SHA, "UBS English versification")
    result = {}
    for line in raw.decode("utf-8-sig").splitlines():
        match = VRS_MARK.fullmatch(line)
        if not match:
            continue
        start, c, begin, end, target, d, first, last = match.groups()
        if start not in VRS_CODES or start != target:
            continue
        c, begin, end, d, first, last = map(int, [c, begin, end or begin, d, first, last or first])
        if end - begin != last - first:
            raise ValueError(f"Unsupported canonical range: {line}")
        for i in range(end - begin + 1):
            if not begin + i:
                continue  # VPL has no verse zero. Some titles are merged into verse one.
            key = (VRS_CODES[start], c, begin + i)
            if key in result:
                raise ValueError(f"Repeated versification mapping: {key}")
            result[key] = (d, first + i)
    for verse in range(25, 28):
        result["Rom", 16, verse] = (14, verse - 1)
    return result


def literal_split(text: str, marker: str) -> tuple[str, str]:
    if text.count(marker) != 1:
        raise ValueError(f"Expected one reviewed split marker: {marker}")
    a, b = text.split(marker)
    return f"{a}{marker}".strip(), b.strip()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("mapping", type=Path)
    parser.add_argument("--check", action="store_true", help="Compare generated output without changing files")
    args = parser.parse_args()
    rows = read_source(args.archive)
    mapping = read_mapping(args.mapping)
    text_dir = ROOT / "data/texts"
    catalog = json.loads((text_dir / "catalog.json").read_text())
    editions_dir = ROOT / "data/translation-editions/asv"
    writes = {}
    canon = set()
    report = defaultdict(list)
    books = {}
    for book in catalog["books"]:
        osis, slug = book["osis"], book["slug"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or osis in books:
            raise ValueError(f"Unsafe or duplicate catalog book {slug}")
        file = text_dir / book["work"] / f"{slug}.json"
        bookdata = json.loads(file.read_text())
        if bookdata["osis"] != osis or bookdata["slug"] != slug:
            raise ValueError(f"Catalog/file metadata mismatch: {slug}")
        index = {}
        for row in bookdata["verses"]:
            anchor, chapter, verse = row["osisId"], row["chapter"], row["number"]
            if anchor in canon:
                raise ValueError(f"Duplicate catalog anchor {anchor}")
            canon.add(anchor)
            if anchor != f"{osis}.{chapter}.{verse}":
                report["unsupportedCanonicalSuffix"].append(anchor)
                continue
            if not row["original"] and not row["omittedInBase"]:
                raise ValueError(f"Original status mismatch at {anchor}")
            index[chapter, verse] = (anchor, row["omittedInBase"])
        books[osis] = slug, index
    if set(books) != set(CODES.values()):
        raise ValueError("Catalog and pinned ASV canon do not match")

    data: dict[str, dict[str, str]] = defaultdict(dict)
    reasons = Counter()

    def put(osis: str, c: int, v: int, body: str) -> None:
        slug, index = books[osis]
        anchor = f"{osis}.{c}.{v}"
        if (c, v) not in index:
            raise ValueError(f"Mapped row outside catalog: {anchor}")
        actual, omitted = index[c, v]
        if omitted:
            report["excludedOmittedCanonical"].append(actual)
            return
        if not body or actual in data[slug]:
            raise ValueError(f"Blank or duplicate emitted anchor: {actual}")
        data[slug][actual] = body

    joined = {
        ("Acts", 19, 40): (("Acts", 19, 40), ("Acts", 19, 41)),
        ("2Cor", 13, 12): (("2Cor", 13, 12), ("2Cor", 13, 13)),
    }
    splits = {
        ("Rev", 13, 1): ((("Rev", 12, 18), ("Rev", 13, 1)), "sand of the sea."),
        ("3John", 1, 14): ((("3John", 1, 14), ("3John", 1, 15)), "face to face."),
    }
    consumed = {ref for group in joined.values() for ref in group} | set(splits)
    for ref, body in rows.items():
        osis, c, v = ref
        label = f"{osis}.{c}.{v}"
        if not body:
            report["blankSource"].append(label)
            continue
        if ref == ("Neh", 7, 68):
            report["sourceOnly"].append(label)
            continue
        if ref in consumed:
            continue
        if ref in AMBIGUOUS or (osis == "Ps" and v == 1 and ref in mapping):
            report["ambiguousSourceBoundary"].append(label)
            continue
        # ASV 2 Cor 13:14 is the benediction in the catalog's Greek 13:13.
        tc, tv = (13, 13) if ref == ("2Cor", 13, 14) else mapping.get(ref, (c, v))
        if (tc, tv) not in books[osis][1]:
            report["sourceOnly"].append(label)
            continue
        put(osis, tc, tv, body)
    for ref, sources in joined.items():
        put(*ref, " ".join(rows[source] for source in sources))
        report["joinedSource"].extend(".".join(map(str, s)) for s in sources)
    for ref, (targets, marker) in splits.items():
        for target, text in zip(targets, literal_split(rows[ref], marker), strict=True):
            put(*target, text)
        report["splitSource"].append(".".join(map(str, ref)))

    keyfunc = lambda anchor: tuple(map(int, anchor.split(".")[1:]))
    published = set()
    for slug, edition in sorted(data.items()):
        ordered = dict(sorted(edition.items(), key=lambda item: keyfunc(item[0])))
        writes[editions_dir / f"{slug}.json"] = json.dumps(ordered, ensure_ascii=False, separators=(",", ":")) + "\n"
        published.update(edition)
    # Independent, reviewed verse-boundary sentinels in the canonical payload.
    fixtures = {
        "genesis": {"Gen.32.1": ("Gen", 31, 55), "Gen.32.2": ("Gen", 32, 1)},
        "exodus": {"Exod.7.26": ("Exod", 8, 1), "Exod.8.1": ("Exod", 8, 5)},
        "psalms": {"Ps.51.4": ("Ps", 51, 2)},
        "joel": {"Joel.3.1": ("Joel", 2, 28), "Joel.4.1": ("Joel", 3, 1)},
        "malachi": {"Mal.3.19": ("Mal", 4, 1)},
        "matthew": {"Matt.23.13": ("Matt", 23, 13)},
        "philippians": {"Phil.1.16": ("Phil", 1, 16), "Phil.1.17": ("Phil", 1, 17)},
        "2-corinthians": {"2Cor.13.13": ("2Cor", 13, 14)},
    }
    for slug, targets in fixtures.items():
        for target, source in targets.items():
            if data[slug].get(target) != rows[source]:
                raise ValueError(f"Wrong versification at {target}: expected {source}")
    for forbidden in ("Ps.51.1", "Ps.51.2", "Ps.51.3", "Matt.23.14", "Rom.14.24", "Rom.16.24",
                      "Acts.19.41", "Neh.7.73", "2Cor.13.14"):
        if forbidden in published:
            raise ValueError(f"Unexpected ambiguous, omitted, or noncanonical anchor {forbidden}")
    if len(writes) != len(books) or not published.issubset(canon):
        raise ValueError("Coverage violates catalog invariants")
    report["unavailableCanonical"] = sorted(canon - published)
    summary = {
        "archiveSha256": ARCHIVE_SHA, "vplSha256": TEXT_SHA, "mappingSha256": MAP_SHA,
        "sourceRows": len(rows), "catalogRows": len(canon), "mappedRows": len(published),
        "books": {slug: len(data[slug]) for slug in sorted(data)},
        "exceptions": {reason: sorted(refs) for reason, refs in sorted(report.items())},
    }
    writes[editions_dir / "coverage.json"] = json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        for path, body in writes.items():
            if not path.exists() or path.read_text(encoding="utf-8") != body:
                raise ValueError(f"Corpus artifact differs: {path.relative_to(ROOT)}")
        arbitrary = set(editions_dir.glob("*.json")) - set(writes)
        if arbitrary:
            raise ValueError(f"Unexpected JSON files: {sorted(arbitrary)}")
    else:
        editions_dir.mkdir(parents=True, exist_ok=True)
        for path, body in writes.items():
            path.write_text(body, encoding="utf-8")
    print(f"{len(published)} / {len(canon)} catalog anchors in {len(data)} books")
    reasons.update({reason: len(refs) for reason, refs in report.items()})
    print(dict(sorted(reasons.items())))


if __name__ == "__main__":
    main()
