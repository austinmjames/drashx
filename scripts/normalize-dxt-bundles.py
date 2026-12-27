#!/usr/bin/env python3
"""Normalize author-supplied DXT bundles for review, without database writes.

The output is private until a separate rights/alignment review approves a release
manifest. Source units, notes, headings and metadata are kept separately from
canonical anchors; no verse-number matching or original text is inferred here.
"""
import argparse
import collections
import gzip
import hashlib
import json
import re
import unicodedata
from pathlib import Path

EDITION = "dxt-2026"
SCHEMA = 1
MAX_GZIP = 20_000_000
MAX_JSON = 100_000_000
COLLECTIONS = {
    "tanakh", "new-testament", "book-of-mormon", "pirkei-avot", "didache",
    "jewish-apocrypha", "christian-apocrypha", "quran", "pearl-of-great-price",
    "doctrine-and-covenants", "hadith", "catholic-catechism",
    "protestant-confessions", "kebra-nagast", "apostolic-fathers", "rabbinic-judaism",
}


def slug(name: str) -> str:
    s = unicodedata.normalize("NFKC", name).lower().strip()
    for roman, number in (("iii", "3"), ("ii", "2"), ("i", "1")):
        s = re.sub(r"^" + roman + r"\s+", number + " ", s)
    result = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    if not result or len(result) > 100:
        raise ValueError(f"Invalid normalized book key: {name!r}")
    return result


def require_string(value, context):
    if not isinstance(value, str) or not value.strip() or "\x00" in value:
        raise ValueError(f"{context}: expected non-empty NUL-free string")
    return value


def integer(value, context):
    if type(value) is not int or value < 1:
        raise ValueError(f"{context}: expected positive integer")
    return value


def metadata_except(value, excluded):
    return {k: v for k, v in value.items() if k not in excluded}


def raw_chapters(data):
    if isinstance(data.get("documents"), list):
        for document in data["documents"]:
            yield None, None, document
    elif isinstance(data.get("batches"), list):
        for batch in data["batches"]:
            yield None, None, batch
    elif isinstance(data.get("lessons"), list):
        for lesson in data["lessons"]:
            yield None, None, lesson
    elif isinstance(data.get("surahs"), list):
        for chapter in data["surahs"]:
            yield None, None, chapter
    elif isinstance(data.get("sections"), list):
        for chapter in data["sections"]:
            yield None, None, chapter
    elif isinstance(data.get("chapters"), list):
        for chapter in data["chapters"]:
            yield None, None, chapter
    elif isinstance(data.get("books"), list):
        for book in data["books"]:
            if isinstance(book.get("verses"),list):
                yield None,None,book
            else:
                for chapter in book["chapters"]:
                    yield metadata_except(book, {"chapters"}), metadata_except(chapter, {"data"}), chapter["data"]
    else:
        raise ValueError("Unrecognized bundle structure")


def normalize_note(note, position, unit_id):
    if not isinstance(note, dict):
        raise ValueError(f"{unit_id}: malformed note")
    note_type = require_string(note.get("type"), f"{unit_id} note type")
    present = [(key, note[key]) for key in ("text", "body", "note") if key in note]
    if len(present) != 1:
        raise ValueError(f"{unit_id}: ambiguous or missing note body")
    key, value = present[0]
    text = require_string(value, f"{unit_id} note {position}")
    return {
        "id": f"{unit_id}:note:{position}",
        "position": position,
        "type": note_type,
        "body": text,
        "sourceBodyField": key,
        # Preserve source ID, label, title, anchor, sources and other fields.
        "sourceMetadata": metadata_except(note, {"type", key}),
    }


def normalize(collection, path):
    if collection not in COLLECTIONS:
        raise ValueError(f"Unknown collection: {collection}")
    raw = Path(path).read_bytes()
    if len(raw) > MAX_GZIP:
        raise ValueError("Compressed source exceeds review size limit")
    # Bound decompression before allocating the complete JSON document.
    import io
    with gzip.GzipFile(fileobj=io.BytesIO(raw)) as stream:
        uncompressed = stream.read(MAX_JSON + 1)
    if len(uncompressed) > MAX_JSON:
        raise ValueError("Uncompressed source exceeds review size limit")
    data = json.loads(uncompressed)
    if data.get("schemaVersion") != "1.9.2":
        raise ValueError(f"Unrecognized source schema: {data.get('schemaVersion')}")
    units, chapters = [], []
    seen_units, seen_chapters = set(), set()
    footnote_total = 0
    book_names = {}
    for outer, source_wrapper, c in raw_chapters(data):
        is_quran = collection == "quran"
        declaration = collection == "doctrine-and-covenants" and c.get("chapter") in ("OD-1", "OD-2")
        colophon = collection=="kebra-nagast" and c.get("chapter") is None
        if colophon:
            source_address="colophon"
            chapter_number=1
            book_title="Kebra Nagast — Colophon"
            book_key="kebra-nagast-colophon"
        elif declaration:
            # Declarations are distinct works/units, not fictional sections 139/140.
            source_address = c["chapter"]
            chapter_number = 1
            book_key = "official-declaration-" + source_address[-1]
            book_title = "Official Declaration " + source_address[-1]
        elif collection == "hadith":
            # The source's first three files all use chapter 1. Keep each
            # ingestion batch distinct without calling it a canonical chapter.
            # sourceAddress and per-unit hadith numbers retain the real citation.
            source_address = integer(c.get("chapter"), "source chapter")
            chapter_number = integer(c.get("batch"), "ingestion batch")
            book_title = require_string(c.get("book"), "book name")
            book_key = slug(book_title)
        elif collection == "apostolic-fathers":
            source_address = integer(c.get("chapter"), "Apostolic Fathers source document chapter")
            doc_id = require_string(c.get("bookId"), "Apostolic Fathers source document ID")
            if re.fullmatch(r"1-clement-\d+",doc_id):
                book_key, book_title = "1-clement", "1 Clement"
                chapter_number = source_address
            elif re.fullmatch(r"(?:epistle-of-)?barnabas-\d+",doc_id):
                book_key, book_title = "barnabas", "Epistle of Barnabas"
                chapter_number = source_address
            elif re.fullmatch(r"hermas-(vision|mandate|similitude)-\d+",doc_id):
                kind = doc_id.split("-")[1]
                book_key, book_title = "shepherd-of-hermas", "Shepherd of Hermas"
                # Source documents are ordered by division, not canonical
                # reading order. Preserve their exact address and reference.
                chapter_number = {"vision":0,"mandate":5,"similitude":17}[kind]+source_address
            elif doc_id in {"ignatius-ephesians","ignatius-magnesians","ignatius-trallians","ignatius-romans","ignatius-philadelphians","ignatius-smyrnaeans","ignatius-polycarp"}:
                book_key = doc_id
                book_title = require_string(c.get("book"), "Ignatius letter").split(" (")[0]
                # Each supplied letter is one source document, NOT a single
                # canonical chapter. The actual letter chapter/section is in
                # the verse-level source reference and baseRefs metadata.
                chapter_number = 1
            else:
                raise ValueError(f"Unrecognized Apostolic Fathers document ID: {doc_id}")
        elif is_quran:
            chapter_number = integer(c.get("surah"), "surah")
            book_key = f"surah-{chapter_number:03d}"
            book_title = require_string(c.get("englishName"), "surah name")
            source_address = chapter_number
        else:
            chapter_number = integer(c.get("chapter"), "chapter")
            book_title = require_string(c.get("book"), "book name")
            book_key = slug(book_title)
            source_address = chapter_number
        book_names.setdefault(book_key, book_title)
        if book_names[book_key] != book_title:
            raise ValueError(f"Book key collision: {book_key}")
        chapter_id = f"{EDITION}:{collection}:{book_key}:{chapter_number}"
        if chapter_id in seen_chapters:
            raise ValueError(f"Duplicate chapter: {chapter_id}")
        seen_chapters.add(chapter_id)
        vs = c.get("verses")
        if not isinstance(vs, list) or c.get("verseCount") != len(vs):
            raise ValueError(f"{chapter_id}: verse count mismatch")
        chapters.append({
            "id": chapter_id, "bookKey": book_key, "bookTitle": book_title,
            "chapter": chapter_number, "sourceAddress": source_address, "unitCount": len(vs),
            "sourceBookId": c.get("bookId"),
            "outerBookMetadata": outer, "sourceFileMetadata": source_wrapper,
            "sourceMetadata": metadata_except(c, {"verses"}),
        })
        for v in vs:
            vn = integer(v.get("verse"), f"{chapter_id}: verse")
            if colophon:
                if v.get("chapter") is not None or v.get("baseRefs",{}).get("source_chapter")!="colophon" or not str(v.get("ref","")).startswith("KN Col:"):
                    raise ValueError("Invalid Kebra Nagast colophon citation")
            elif v.get("chapter") != source_address:
                raise ValueError(f"{chapter_id}: unit chapter mismatch")
            if is_quran:
                if v.get("surah") != chapter_number or v.get("ayah") != vn:
                    raise ValueError(f"{chapter_id}: Quran address mismatch")
            elif declaration:
                if v.get("book") != "Doctrine and Covenants" or not str(v.get("ref","")).startswith(source_address+":"):
                    raise ValueError(f"{chapter_id}: official declaration reference mismatch")
            elif collection=="apostolic-fathers":
                if v.get("book")!=c.get("book"):
                    raise ValueError(f"{chapter_id}: source book mismatch")
            elif not colophon and slug(require_string(v.get("book"), "unit book")) != book_key:
                raise ValueError(f"{chapter_id}: unit book mismatch")
            unit_id = f"{chapter_id}:{vn}"
            if unit_id in seen_units:
                raise ValueError(f"Duplicate unit: {unit_id}")
            seen_units.add(unit_id)
            ref = require_string(v.get("ref"), unit_id + " reference")
            body = require_string(v.get("translation"), unit_id + " translation")
            footnotes = v.get("footnotes")
            if not isinstance(footnotes, list):
                raise ValueError(f"{unit_id}: footnotes must be array")
            notes = [normalize_note(n, i, unit_id) for i, n in enumerate(footnotes, 1)]
            footnote_total += len(notes)
            units.append({
                "id": unit_id, "chapterId": chapter_id, "bookKey": book_key,
                "chapter": chapter_number, "unitNumber": vn,
                "ref": ref, "body": body, "footnotes": notes,
                # Retain saying, section, manuscriptRef, mtRef, baseRefs, etc.
                "sourceMetadata": metadata_except(v, {"translation", "footnotes"}),
                "alignmentState": "unreviewed", "canonicalAnchors": [],
            })
    # Each source supplies either one of these totals or per-chapter counts.
    for key in ("totalVerses", "verseCount", "totalUnits", "totalVersesAndUnits", "totalHadiths", "totalVerseCount"):
        if key in data and data[key] != len(units):
            raise ValueError(f"{collection}: {key} mismatch")
    for key in ("totalFootnotes", "footnoteCount"):
        if isinstance(data.get(key), int) and data[key] != footnote_total:
            raise ValueError(f"{collection}: {key} mismatch")
    if collection in ("hadith", "catholic-catechism"):
        address = "hadith" if collection == "hadith" else "question"
        expected_count = data["totalHadiths" if collection == "hadith" else "verseCount"]
        supplied = [integer(u["sourceMetadata"].get(address), address) for u in units]
        if supplied != list(range(1, expected_count + 1)):
            raise ValueError(f"{collection}: global reference sequence mismatch")
        if collection == "hadith":
            if len(chapters) != data["batchCount"] or [c["chapter"] for c in chapters] != list(range(1, len(chapters)+1)):
                raise ValueError("Hadith batch mismatch")
        elif len(chapters) != data["lessonCount"] or [c["chapter"] for c in chapters] != list(range(1, len(chapters)+1)):
            raise ValueError("Catechism lesson mismatch")
    if collection == "doctrine-and-covenants":
        sections = {c["sourceAddress"] for c in chapters if isinstance(c["sourceAddress"],int)}
        declarations = {c["sourceAddress"] for c in chapters if isinstance(c["sourceAddress"],str)}
        if sections != set(range(1, data["sectionCount"]+1)) or declarations != {"OD-1","OD-2"} or len(declarations)!=data["officialDeclarationCount"] or len(chapters)!=data["fileCount"]:
            raise ValueError("Doctrine and Covenants section/declaration mismatch")
    if collection=="protestant-confessions":
        if len(chapters)!=data["fileCount"]:raise ValueError("Confessions document count mismatch")
        for book,meta,field in [("augsburg-confession-1530","augsburgConfession1530","articles"),("westminster-confession-of-faith-1646-1647","westminsterConfession1646","chapters")]:
            cells=[c for c in chapters if c["bookKey"]==book]
            if [c["chapter"] for c in cells]!=list(range(1,data["breakdown"][meta][field]+1)) or sum(c["unitCount"] for c in cells)!=data["breakdown"][meta]["verses"]:
                raise ValueError(f"Confession coverage mismatch: {book}")
    if collection=="rabbinic-judaism":
        if len(chapters)!=data["fileCount"] or len(book_names)!=3:
            raise ValueError("Rabbinic Judaism document/work count mismatch")
        for key,count,units_count,notes_count in [("mishnah-berakhot",9,57,72),("mishnah-sanhedrin",11,71,77),("passover-haggadah",1,26,26)]:
            cs=[c for c in chapters if c["bookKey"]==key]
            us=[u for u in units if u["bookKey"]==key]
            if [c["chapter"] for c in cs]!=list(range(1,count+1)) or len(us)!=units_count or sum(len(u["footnotes"]) for u in us)!=notes_count:
                raise ValueError(f"Rabbinic Judaism coverage mismatch: {key}")
        if len({(u["bookKey"],u["ref"]) for u in units})!=len(units):
            raise ValueError("Duplicate Rabbinic Judaism source reference")
    if collection=="apostolic-fathers":
        if len(chapters)!=data["fileCount"] or len(book_names)!=10:
            raise ValueError("Apostolic Fathers document/work count mismatch")
        for key,expected in {"1-clement":65,"barnabas":21,"shepherd-of-hermas":27}.items():
            if sorted(c["chapter"] for c in chapters if c["bookKey"]==key)!=list(range(1,expected+1)):
                raise ValueError(f"Apostolic Fathers source chapter coverage mismatch: {key}")
        keys=[(u["bookKey"],u["ref"]) for u in units]
        if len(set(keys))!=len(keys):raise ValueError("Duplicate Apostolic Fathers source reference")
    if collection=="kebra-nagast":
        actual=[c["sourceAddress"] for c in chapters]
        if actual!=list(range(1,data["chapterCount"]+1))+["colophon"] or len(chapters)!=data["fileCount"] or not data["includesColophon"]:
            raise ValueError("Kebra chapter/colophon coverage mismatch")
    for key in ("chapterCount", "surahCount"):
        if collection=="kebra-nagast" and key=="chapterCount":continue
        if isinstance(data.get(key), int) and data[key] != len(chapters):
            raise ValueError(f"{collection}: {key} mismatch")
    return {
        "schemaVersion": SCHEMA, "edition": EDITION, "collection": collection,
        "source": {"filename": Path(path).name, "schemaVersion": data["schemaVersion"],
                   "sha256": hashlib.sha256(raw).hexdigest(), "compressedBytes": len(raw)},
        "state": "unreviewed", "rightsState": "unreviewed", "units": units,
        "chapters": chapters, "bookCount": len(book_names), "unitCount": len(units),
        "footnoteCount": footnote_total,
        "sourceMetadata": metadata_except(data, {"chapters", "books", "surahs", "sections", "batches", "lessons", "documents"}),
        "sourceBookMetadata": [metadata_except(b, {"chapters"}) if isinstance(b.get("chapters"), list) and b.get("chapters") and isinstance(b["chapters"][0], dict) else metadata_except(b, {"verses"}) if isinstance(b.get("verses"),list) else b for b in data.get("books", [])],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("input", nargs="+", help="collection=path.gz")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    summaries = []
    seen = set()
    for item in args.input:
        collection, path = item.split("=", 1)
        if collection in seen:
            raise ValueError(f"Duplicate collection: {collection}")
        seen.add(collection)
        result = normalize(collection, path)
        body = json.dumps(result, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()
        compressed = gzip.compress(body, mtime=0)
        destination = args.output / f"{collection}.review.json.gz"
        destination.write_bytes(compressed)
        summaries.append({
            "collection": collection, "source": result["source"],
            "unitCount": result["unitCount"], "footnoteCount": result["footnoteCount"],
            "chapterCount": len(result["chapters"]), "bookCount": result["bookCount"],
            "reviewSha256": hashlib.sha256(compressed).hexdigest(),
        })
    manifest = {
        "schemaVersion": SCHEMA, "edition": EDITION, "state": "unreviewed",
        "collections": summaries, "units": sum(x["unitCount"] for x in summaries),
        "footnotes": sum(x["footnoteCount"] for x in summaries),
    }
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False)+"\n")
    print(json.dumps(manifest, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
