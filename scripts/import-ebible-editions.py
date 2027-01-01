#!/usr/bin/env python3
"""Compile public-domain eBible.org Bibles into exact DrashX verse keys (#210).

Usage: python3 -I scripts/import-ebible-editions.py <folder>
The folder holds one unpacked USFM download per edition, named by eBible id.
Luther and Reina-Valera carry separate, careful word numbers, so each checks the other's verse
boundaries and both check Segond. Luther also prints the traditional number, such as [32:1].
A verse whose place is not certain is left out; the reader then shows its default text.
"""
from collections import Counter, defaultdict
import gzip, hashlib, json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CODES = dict(zip(
    "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(),
    "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split(),
    strict=True))
# slug: (eBible id, psalm titles sit inside verse one)
EDITIONS = {"segond-1910": ("fraLSG", False), "luther-1912": ("deu1912", True), "reina-valera-1909": ("spaRV1909", True), "van-dyck": ("arb-vd", False)}
# Lines that are headings, notes or book titles, not verse text.
HEADINGS = re.compile(r"^\\(?:ms?\d?r?|mr|s\d?|r|sr|cl|cp|cd|d|qa|toc\d?|h|mt\d?|imt?\d?|is\d?|io\d?|ip[ir]?|ib|ie|id|ide|rem)\b(?!\*)")
PARAGRAPH_M = re.compile(r"^\\m(?=\s|$)")


def read(folder):
    """{(book, chapter, verse): (plain text, word numbers)}"""
    rows = {}
    for file in sorted(folder.glob("*.usfm")):
        raw = file.read_text(encoding="utf-8-sig")
        book = CODES.get(raw[4:7])
        if not book:
            continue
        raw = re.sub(r"\\(f|x|fe) .*?\\\1\*", "", raw, flags=re.S)
        lines = [line for line in raw.splitlines() if PARAGRAPH_M.match(line) or not HEADINGS.match(line)]
        chapter = 0
        for part in re.split(r"(?=\\[cv] )", "\n".join(lines)):
            if part.startswith("\\c "):
                chapter = int(part.split()[1])
            elif part.startswith("\\v "):
                _, number, body = (part + " ").split(None, 2) if len(part.split(None, 2)) == 3 else (*part.split(None, 1), "")
                numbers = Counter(re.sub(r"([HG])0*", r"\1", n) for n in re.findall(r'strong="([HG]\d+)', body))
                text = re.sub(r'\|[^\\]*?(?=\\\+?\w+\*)', "", body)
                text = unicodedata.normalize("NFC", re.sub(r"\s+", " ", re.sub(r"\\\+?[a-z]+\d?\*?\s?", lambda m: "" if m[0].rstrip().endswith("*") and not m[0].endswith(" ") else " " if m[0].rstrip().endswith("*") else "", text)).strip())
                key = (book, chapter, int(number))
                if key in rows or "\\" in text or "|" in text or any(unicodedata.category(ch) in ("Cc", "Co", "Cs") or ch in "<>" for ch in text):
                    raise ValueError(f"Unreadable or repeated verse {file.name} {key}: {text[:80]}")
                rows[key] = (text, numbers)
    return rows


def main():
    source = Path(sys.argv[1])
    english = json.loads((ROOT / "data/versification/english.json").read_text())
    canon, books = {}, {}
    for book in json.loads((ROOT / "data/texts/catalog.json").read_text())["books"]:
        if book["work"] not in ("tanakh", "nt"):
            continue
        books[book["osis"]] = book["slug"]
        for verse in json.loads((ROOT / "data/texts" / book["work"] / f"{book['slug']}.json").read_text())["verses"]:
            canon[book["osis"], verse["chapter"], verse["number"]] = bool(verse["omittedInBase"])
    counts = Counter((b, c) for b, c, _ in canon)

    # Where each DrashX verse stands in English numbering, only when it is one verse for one verse.
    named = {}
    for (b, c, v) in canon:
        here = english.get(b, {})
        names = here.get("aliases", {}).get(f"{c}.{v}", [f"{c}.{v}"])
        named[b, c, v] = [] if f"{c}.{v}" in here.get("unavailable", []) else [(b, *map(int, n.split("."))) for n in names]
    for v in range(24, 27):
        named["Rom", 14, v] = [("Rom", 16, v + 1)]
    named["2Cor", 13, 13] = [("2Cor", 13, 14)]
    named["2Cor", 13, 12] = []  # English prints this as two verses.
    used = Counter(n for names in named.values() for n in names)
    single = {at: names[0] for at, names in named.items() if len(names) == 1 and used[names[0]] == 1}

    texts = {slug: read(source / ebible) for slug, (ebible, _) in EDITIONS.items()}
    english_chapters = Counter((b, c) for b, c, _ in texts["luther-1912"])
    checkers = {"luther-1912": ["reina-valera-1909"], "reina-valera-1909": ["luther-1912"], "segond-1910": ["luther-1912", "reina-valera-1909"], "van-dyck": []}
    def likeness(a, b):
        a, b = set(a), set(b)
        return len(a & b) / len(a | b) if a | b else 0

    for slug, (ebible, titled) in EDITIONS.items():
        rows = texts[slug]
        chapters = Counter((b, c) for b, c, _ in rows)
        out, why = defaultdict(dict), Counter()
        for at, omitted in canon.items():
            b, c, v = at
            if omitted:
                why["not in the Greek base text"] += 1; continue
            in_english = at in single and chapters[single[at][:2]] == english_chapters[single[at][:2]]
            in_hebrew = chapters[b, c] == counts[b, c] and (slug == "segond-1910" or chapters[b, c] != english_chapters[b, c])
            places = list(dict.fromkeys(([at] if in_hebrew else []) + ([single[at]] if in_english else [])))
            places = [n for n in places if n in rows and rows[n][0]]
            if not places:
                why["numbered differently"] += 1; continue
            if titled and b == "Ps" and places[0][2] == 1 and places[0] != at:
                why["psalm title printed inside the verse"] += 1; continue
            want = Counter()
            for other in checkers[slug]:
                want |= texts[other].get(single.get(at), ("", Counter()))[1]
            score = {n: likeness(rows[n][1], want) for n in places}
            pick = max(places, key=score.get)
            near = max((likeness(rows[n][1], want) for d in (-1, 1) if (n := (pick[0], pick[1], pick[2] + d)) in rows), default=0)
            if near > score[pick] or (len(places) > 1 and score[places[0]] == score[places[1]]):
                why["boundary not certain"] += 1; continue
            if "[" in re.sub(r"^\[\d+:\d+\]", "", rows[pick][0]) and slug == "luther-1912":
                why["editor's mark inside the verse"] += 1; continue
            printed = re.match(r"\[(\d+):(\d+)\] ?", rows[pick][0])
            if printed and (int(printed[1]), int(printed[2])) != (c, v):
                why["printed number disagrees"] += 1; continue
            out[b][f"{b}.{c}.{v}"] = re.sub(r"^\[\d+:\d+\] ?", "", rows[pick][0])
        # These three reviewed editions print Philippians 1:16 and 1:17 in the reverse order
        # from the Greek base. Segond 1910 already has the Greek order and must never be swapped.
        # Both rows must be present: don't fill a missing or uncertain anchor.
        phil = out["Phil"]
        if slug in {"luther-1912", "reina-valera-1909", "van-dyck"} and "Phil.1.16" in phil and "Phil.1.17" in phil:
            phil["Phil.1.16"], phil["Phil.1.17"] = phil["Phil.1.17"], phil["Phil.1.16"]
        folder = ROOT / "data/translation-editions" / slug
        folder.mkdir(parents=True, exist_ok=True)
        for b, book_slug in books.items():
            body = json.dumps(out[b], ensure_ascii=False, separators=(",", ":")).encode()
            (folder / f"{book_slug}.json.gz").write_bytes(gzip.compress(body, 9, mtime=0))
        total = sum(len(verses) for verses in out.values())
        digest = hashlib.sha256(b"".join(file.read_bytes() for file in sorted((source / ebible).glob("*.usfm")))).hexdigest()
        (folder / "coverage.json").write_text(json.dumps({"source": f"https://ebible.org/Scriptures/{ebible}_usfm.zip", "usfmSha256": digest, "sourceVerses": len(rows), "verses": total, "leftOut": dict(sorted(why.items()))}, indent=2) + "\n")
        print(slug, total, "of", len(canon), dict(why), "missing by book:", {b: n for b in books if (n := sum(1 for a, o in canon.items() if a[0] == b and not o) - len(out[b])) > 25})


main()
