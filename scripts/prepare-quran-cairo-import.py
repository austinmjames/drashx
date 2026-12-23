#!/usr/bin/env python3
"""Independently licensed Arabic Cairo 1924 fallback.
Extract only the official BBAW TEI's Arabic word content, retaining exact Unicode.
Space-separated token rendering (markup-to-plain conversion), CC BY-SA 4.0.
No Tanzil text or metadata, no imported TEI translations; ClearQuran is separate.
"""
import argparse
import importlib.util
import pathlib
import re
import xml.etree.ElementTree as ET
import zipfile
from io import BytesIO

spec = importlib.util.spec_from_file_location("quran_import", pathlib.Path(__file__).with_name("prepare-quran-import.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
CAIRO_SHA = "6f8265224514c02bf0d286022ba72aa095953b678c8cb36b49f47b5706a36b25"
CAIRO_BLOB = "e6af3bc905eb5552fa73770336a21a792f14a14e"
TITLES_EPUB_SHA = "cd31bbfb93451e3b1455239bd2e723271a7c42411d616d2401adaf816e6f5233"
LICENSE = "CC BY-SA 4.0 (Corpus Coranicum Cairo 1924 Arabic); CC BY-ND 4.0 (ClearQuran)"
AR_NOTICE = ("Corpus Coranicum Project, ed. Michael Marx. TEI Data. Berlin-Brandenburg Academy of Sciences "
    "and Humanities. Cairo 1924 edition, Ḥafṣ ʿan ʿĀṣim. © Berlin-Brandenburgische Akademie der "
    "Wissenschaften 2024. CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/. "
    "Source https://github.com/telota/corpus-coranicum-tei/blob/main/data/cairo_quran/cairoquran.xml "
    "Git blob " + CAIRO_BLOB + ". Arabic words extracted from TEI and separated by spaces; no word characters "
    "changed or normalized. The extracted Arabic dataset remains CC BY-SA 4.0. "
    "English translation is independently licensed, not an adaptation of this dataset.")

def cairo_words(raw):
    root = ET.fromstring(raw)
    ns = {"t":"http://www.tei-c.org/ns/1.0"}
    xml_id = "{http://www.w3.org/XML/1998/namespace}id"
    arabic_divs = root.findall("./t:text/t:body/t:div[@type='arabic_text']", ns)
    if len(arabic_divs) != 1:
        raise ValueError("Arabic source section missing or ambiguous")
    arabic = {}
    counts = {}
    words = 0
    for i, surah in enumerate(arabic_divs[0].findall("t:lg", ns), 1):
        if surah.get("n") != str(i) or surah.get(xml_id) != f"sura-{i:03}":
            raise ValueError("Surah numbering mismatch")
        verses = surah.findall("t:lg", ns)
        if not verses:
            raise ValueError("Empty surah")
        counts[i] = len(verses)
        for j, verse in enumerate(verses, 1):
            if verse.get("n") != str(j) or verse.get(xml_id) != f"verse-{i:03}-{j:03}":
                raise ValueError("Ayah numbering mismatch")
            lines = verse.findall("t:l", ns)
            if len(lines) != 1:
                raise ValueError("Unexpected noncanonical verse markup")
            tokens = lines[0].findall("t:w", ns)
            if len(tokens) != len(list(lines[0])) or not tokens:
                raise ValueError("Non-word content or empty verse")
            for k, token in enumerate(tokens, 1):
                if token.get(xml_id) != f"w-{i:03}-{j:03}-{k:03}" or list(token) or not token.text or not token.text.strip():
                    raise ValueError("Invalid word identity or nested text")
            arabic[i,j] = " ".join(token.text for token in tokens)
            words += len(tokens)
    if len(counts) != 114 or sum(counts.values()) != 6236 or words != 77432:
        raise ValueError("TEI source mismatch: expected 114/6236/77432")
    return counts, arabic

def titles(raw, counts):
    with zipfile.ZipFile(BytesIO(raw)) as z:
        root = ET.fromstring(z.read("OEBPS/contents.xhtml"))
    ns = {"x":"http://www.w3.org/1999/xhtml"}
    result = []
    for a in root.findall(".//x:a", ns):
        match = re.fullmatch(r"surah(\d{3})\.xhtml", a.get("href", ""))
        if not match:
            continue
        i = int(match[1])
        text = "".join(a.itertext())
        if i==1 and len(result)==114 and text=="Start of the Quran":
            continue
        title = re.fullmatch(r"(\d+)\xa0\xa0(.+)\xa0\xa0•\xa0\xa0(.+)", text)
        if not title or int(title[1]) != i or i != len(result)+1:
            raise ValueError("Surah title identity mismatch")
        result.append((i, counts[i], title[3], "", title[2]))
    if len(result) != 114:
        raise ValueError("Incomplete title list")
    return result

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cairo-tei", required=True)
    p.add_argument("--titles-epub", required=True)
    p.add_argument("--english-zip", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--arabic-extract", required=True, help="Separate plain Arabic CC BY-SA artifact")
    a = p.parse_args()
    counts, ar = cairo_words(base.checked(a.cairo_tei, CAIRO_SHA))
    meta = titles(base.checked(a.titles_epub, TITLES_EPUB_SHA), counts)
    with zipfile.ZipFile(BytesIO(base.checked(a.english_zip, base.ENGLISH_ZIP_SHA))) as z:
        en_bytes = z.read(base.ENGLISH_MEMBER)
        if base.digest(en_bytes) != base.ENGLISH_SHA:
            raise ValueError("English edition mismatch")
    en, en_notice = base.numbered(en_bytes)
    if list(ar) != list(en) or "CC BY-ND 4.0" not in en_notice:
        raise ValueError("Independent numbered English alignment mismatch")
    prefix = ("Arabic: Corpus Coranicum Cairo 1924 (Ḥafṣ ʿan ʿĀṣim), BBAW, CC BY-SA 4.0. "
              "Surah names and translation by Talal Itani, ClearQuran.com, Allah Edition, October 9, 2026, CC BY-ND 4.0. "
              "Separate editions and licenses; Quran reading only, Arabic and English unchanged.")
    with pathlib.Path(a.output).open("x", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(base.statements(meta,ar,en,AR_NOTICE,en_notice,license=LICENSE,attribution_prefix=prefix,
            work_title="Quran · Cairo 1924", source_url="https://github.com/telota/corpus-coranicum-tei"))+"\n")
    with pathlib.Path(a.arabic_extract).open("x", encoding="utf-8", newline="\n") as f:
        for (surah,ayah),body in ar.items(): f.write(f"{surah}|{ayah}|{body}\n")
        f.write("\n# "+AR_NOTICE+"\n")
    print("Verified 114 surahs, 6,236 ayahs, 77,432 original TEI word tokens, separately licensed titles and exact English alignment.")
    print("SQL SHA:",base.digest(pathlib.Path(a.output).read_bytes()))
    print("Arabic extract SHA:",base.digest(pathlib.Path(a.arabic_extract).read_bytes()))

if __name__ == "__main__":
    main()
