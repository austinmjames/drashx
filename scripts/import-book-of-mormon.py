#!/usr/bin/env python3
"""Import the 1830 and 1920 Book of Mormon verse texts from pinned BYU OpenScripture.

Reads only the 1830 and 1920 columns. Does not copy 1981/2013 Church text,
chapter headings, or footnotes. Does not connect to a database.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEXTS = ROOT / "data" / "texts"
REVIEW = json.loads((ROOT / "data/corpus-imports/lds-review.json").read_text())
BYU_COMMIT = "5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d"
SOURCE_URL = f"https://github.com/BYU-ODH/OpenScripture/tree/{BYU_COMMIT}"
LICENSE = "cc-by-4.0"
ORIGINAL_ATTRIBUTION = (
    "1830 Palmyra edition (U.S. public domain). Digitized by BYU OpenScripture, "
    "WordCruncher and BYU Office of Digital Humanities, CC BY 4.0 "
    "(https://creativecommons.org/licenses/by/4.0/). Source revision "
    f"{BYU_COMMIT}. Modern verse references; 1981/2013 Church headings and footnotes excluded. "
    "Alma 9:33 and Alma 46:17 are present in this 1830 witness; printed 1830 page 248 "
    "confirms Alma 9:33. https://www.josephsmithpapers.org/paper-summary/book-of-mormon-1830/254"
)
TRANSLATION_ATTRIBUTION = (
    "1920 Salt Lake City edition (U.S. public domain). Digitized by BYU OpenScripture, "
    "WordCruncher and BYU Office of Digital Humanities, CC BY 4.0 "
    "(https://creativecommons.org/licenses/by/4.0/). Source revision "
    f"{BYU_COMMIT}. Verse text only; 1981/2013 Church chapter headings and footnotes excluded. "
    "Compare the printed facsimile https://archive.org/details/bookofmormonacco00bookuoft."
)
BOOKS = [
    ("1 Nephi", "1Ne", "1-nephi", "1 Nephi", 22, 618),
    ("2 Nephi", "2Ne", "2-nephi", "2 Nephi", 33, 779),
    ("Jacob", "Jacob", "jacob", "Jacob", 7, 203),
    ("Enos", "Enos", "enos", "Enos", 1, 27),
    ("Jarom", "Jarom", "jarom", "Jarom", 1, 15),
    ("Omni", "Omni", "omni", "Omni", 1, 30),
    ("Words of Mormon", "WofM", "words-of-mormon", "Words of Mormon", 1, 18),
    ("Mosiah", "Mosiah", "mosiah", "Mosiah", 29, 785),
    ("Alma", "Alma", "alma", "Alma", 63, 1975),
    ("Helaman", "Hel", "helaman", "Helaman", 16, 497),
    ("3 Nephi", "3Ne", "3-nephi", "3 Nephi", 30, 785),
    ("4 Nephi", "4Ne", "4-nephi", "4 Nephi", 1, 49),
    ("Mormon", "Morm", "mormon", "Mormon", 9, 227),
    ("Ether", "Ether", "ether", "Ether", 15, 433),
    ("Moroni", "Moro", "moroni", "Moroni", 10, 163),
]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(message)


def join_column(byu: Path, title: str, column: str) -> dict[str, str]:
    actual: dict[str, list[str]] = defaultdict(list)
    path = byu / "book-of-mormon" / f"{title}.tsv"
    with path.open(encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle, delimiter="\t", quoting=csv.QUOTE_NONE):
            ref, token = row["Citation"], row[column]
            if not ref or token == "∅":
                continue
            check(ref.startswith(title + " ") and isinstance(token, str), f"Wrong source token: {ref}")
            actual[ref].append(" " if token == "⌴" else token)
    return {ref: "".join(parts).strip() for ref, parts in actual.items()}


def chapter_numbers(verses: list[dict]) -> list[int]:
    return sorted({verse["chapter"] for verse in verses})


def load_json(path: Path):
    return json.loads(path.read_text())


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def import_books(byu: Path) -> list[dict]:
    expected_hashes = REVIEW["bookOfMormon1920"]["sourceHashes"]
    check(digest(byu / "README.md") == expected_hashes["README.md"], "README hash mismatch")
    check(digest(byu / "LICENSE.md") == expected_hashes["LICENSE.md"], "LICENSE hash mismatch")
    books = []
    total = 0
    for title, osis, slug, display, n_chapters, n_verses in BOOKS:
        relative = f"book-of-mormon/{title}.tsv"
        check(digest(byu / relative) == expected_hashes[relative], f"Source hash mismatch: {relative}")
        original = join_column(byu, title, "1830")
        translation = join_column(byu, title, "1920")
        verses = []
        for chapter in range(1, n_chapters + 1):
            number = 1
            while True:
                ref = f"{title} {chapter}:{number}"
                if ref not in original and ref not in translation:
                    break
                src = original.get(ref, "")
                eng = translation.get(ref, "")
                check(any(ch.isalpha() for ch in src), f"Blank 1830 verse: {ref}")
                check(any(ch.isalpha() for ch in eng), f"Blank 1920 verse: {ref}")
                check(not any(unicodedata.category(ch)[0] == "C" for ch in src + eng), f"Control character: {ref}")
                verses.append({
                    "osisId": f"{osis}.{chapter}.{number}",
                    "chapter": chapter,
                    "number": number,
                    "original": src,
                    "omittedInBase": False,
                    "translation": eng,
                })
                number += 1
            check(number > 1, f"Empty chapter: {title} {chapter}")
        check(len(verses) == n_verses, f"{title} has {len(verses)} verses, expected {n_verses}")
        check(len({verse['chapter'] for verse in verses}) == n_chapters, f"{title} chapter count")
        books.append({
            "osis": osis,
            "slug": slug,
            "title": display,
            "abbreviation": osis,
            "sortOrder": len(books) + 1,
            "verses": verses,
        })
        total += len(verses)
    check(total == 6604, f"Imported {total} verses, expected 6604")
    alma = next(book for book in books if book["slug"] == "alma")
    by_id = {verse["osisId"]: verse for verse in alma["verses"]}
    check("Alma.9.33" in by_id and "Lord did not suffer them" in by_id["Alma.9.33"]["original"], "Alma 9:33 1830 gap unresolved")
    check("Alma.46.17" in by_id and "poured out his soul to God" in by_id["Alma.46.17"]["original"], "Alma 46:17 1830 gap unresolved")
    return books


def merge_catalog(books: list[dict], generated_at: str) -> None:
    catalog = load_json(TEXTS / "catalog.json")
    manifest = load_json(TEXTS / "manifest.json")
    catalog["books"] = [book for book in catalog["books"] if book.get("work") != "book-of-mormon"]
    catalog["generatedAt"] = generated_at
    works = [work for work in catalog.get("works", []) if work.get("slug") != "book-of-mormon"]
    works.append({
        "slug": "book-of-mormon",
        "original": {
            "license": LICENSE,
            "attribution": ORIGINAL_ATTRIBUTION,
            "sourceUrl": SOURCE_URL,
            "editable": True,
        },
        "translation": {
            "license": LICENSE,
            "attribution": TRANSLATION_ATTRIBUTION,
            "sourceUrl": SOURCE_URL,
            "editable": True,
        },
    })
    catalog["works"] = works
    files = []
    out_dir = TEXTS / "book-of-mormon"
    out_dir.mkdir(parents=True, exist_ok=True)
    for book in books:
        relative = f"book-of-mormon/{book['slug']}.json"
        write_json(TEXTS / relative, book)
        files.append({"file": relative})
        catalog["books"].append({
            "osis": book["osis"],
            "slug": book["slug"],
            "title": book["title"],
            "abbreviation": book["abbreviation"],
            "sortOrder": book["sortOrder"],
            "work": "book-of-mormon",
            "direction": "ltr",
            "languageCode": "en",
            "translationTitle": "1920 edition",
            "license": LICENSE,
            "attribution": ORIGINAL_ATTRIBUTION,
            "editable": True,
            "translationLicense": LICENSE,
            "translationAttribution": TRANSLATION_ATTRIBUTION,
            "translationEditable": True,
            "chapters": chapter_numbers(book["verses"]),
            "verses": len(book["verses"]),
        })
    manifest["generatedAt"] = generated_at
    manifest["works"] = [work for work in manifest["works"] if work.get("slug") != "book-of-mormon"]
    manifest["works"].append({
        "slug": "book-of-mormon",
        "title": "Book of Mormon",
        "languageCode": "en",
        "direction": "ltr",
        "license": LICENSE,
        "sourceUrl": SOURCE_URL,
        "attribution": ORIGINAL_ATTRIBUTION,
        "editable": True,
        "baseTranslation": {
            "slug": "bom-1920",
            "title": "Book of Mormon, 1920 edition",
            "languageCode": "en",
            "license": LICENSE,
            "sourceUrl": SOURCE_URL,
            "attribution": TRANSLATION_ATTRIBUTION,
            "editable": True,
        },
        "books": files,
    })
    write_json(TEXTS / "catalog.json", catalog)
    write_json(TEXTS / "manifest.json", manifest)
    notice = (TEXTS / "NOTICE.md").read_text()
    marker = "Book of Mormon original text"
    if marker not in notice:
        notice = notice.rstrip() + "\n\n" + ORIGINAL_ATTRIBUTION.replace("1830 Palmyra", "Book of Mormon original text: 1830 Palmyra", 1) + "\n\n" + TRANSLATION_ATTRIBUTION.replace("1920 Salt Lake", "Book of Mormon translation: 1920 Salt Lake", 1) + "\n"
        (TEXTS / "NOTICE.md").write_text(notice)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("byu", type=Path, help="Pinned BYU-ODH/OpenScripture checkout")
    args = parser.parse_args()
    books = import_books(args.byu)
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
    merge_catalog(books, generated_at)
    print("Imported 15 books, 239 chapters, 6604 verses of the 1830/1920 Book of Mormon.")


if __name__ == "__main__":
    main()
