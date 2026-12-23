#!/usr/bin/env python3
"""Prepare an offline Quran section import, never connect to a database.
All 6,236 numbered ayahs must match the pinned primary-edition files exactly.
No Unicode normalization, stripping marks or changing translation wording.
"""
import argparse
import hashlib
import pathlib
import re
import zipfile
import xml.etree.ElementTree as ET

ARABIC_SHA = "6933e133dd56db778c801bf738848454e43648105a151e8d84d86a7cae39ec5f"
METADATA_SHA = "8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a"
ENGLISH_ZIP_SHA = "3ca939fee6186ce06db165df29dfa2b8e66179c198f41c4924bc2e15be725876"
ENGLISH_SHA = "138b00041d6013f2dd96e84038529044da53748e8c534942af37edd2a4ca3eb5"
ENGLISH_MEMBER = "clearquran-allah-edition.txt"
WORK_LICENSE = "CC BY 3.0 (Tanzil, verbatim only); CC BY-ND 4.0 (ClearQuran)"
WORK_ATTRIBUTION_PREFIX = ("Arabic: Tanzil Quran Text, Uthmani v1.1, © 2007–2026 Tanzil Project; "
    "metadata: Tanzil.info © 2008–2009, CC BY. Translation by Talal Itani, ClearQuran.com, "
    "Allah Edition, October 9, 2026, CC BY-ND 4.0. All text verbatim. "
    "https://tanzil.net/download/ · https://clearquran.com/download/")

def digest(data):
    return hashlib.sha256(data).hexdigest()

def checked(path, expected):
    data = pathlib.Path(path).read_bytes()
    if digest(data) != expected:
        raise ValueError(f"Unreviewed file/checksum: {path}")
    return data

def numbered(data):
    records = {}
    notice = []
    in_notice = False
    for raw in data.decode("utf-8", errors="strict").split("\n"):
        line = raw.removesuffix("\r")
        if not line:
            continue
        if line.startswith("#"):
            in_notice = True
            notice.append(line)
            continue
        if in_notice:
            raise ValueError("Text after copyright notice")
        match = re.fullmatch(r"([1-9][0-9]*)\|([1-9][0-9]*)\|(.+)", line)
        if not match:
            raise ValueError("Malformed source record")
        key = (int(match[1]), int(match[2]))
        if key in records or not match[3].strip() or "\x00" in match[3]:
            raise ValueError("Duplicate or invalid ayah")
        records[key] = match[3]
    return records, "\n".join(notice)

def metadata(data):
    root = ET.fromstring(data)
    if root.tag != "quran" or root.get("version") != "1.0" or root.get("license") != "cc-by":
        raise ValueError("Metadata identity mismatch")
    rows = []
    offset = 0
    for surah in root.findall("./suras/sura"):
        index, count, start = (int(surah.attrib[x]) for x in ("index", "ayas", "start"))
        if index != len(rows) + 1 or count < 1 or start != offset:
            raise ValueError("Invalid surah order/count")
        names = [surah.attrib[x] for x in ("tname", "name", "ename")]
        if any(not name.strip() for name in names):
            raise ValueError("Missing name")
        rows.append((index, count, *names))
        offset += count
    if len(rows) != 114 or offset != 6236:
        raise ValueError("Quran must contain 114 surahs and 6,236 ayahs")
    return rows

def source_bundle(arabic_file, metadata_file, english_zip):
    arabic = checked(arabic_file, ARABIC_SHA)
    meta = metadata(checked(metadata_file, METADATA_SHA))
    archive = checked(english_zip, ENGLISH_ZIP_SHA)
    # Never extract paths; inspect the pinned archive and read exactly two names.
    from io import BytesIO
    with zipfile.ZipFile(BytesIO(archive)) as z:
        if set(z.namelist()) != {ENGLISH_MEMBER, "_readme.txt"}:
            raise ValueError("Unexpected English archive members")
        english = z.read(ENGLISH_MEMBER)
        readme = z.read("_readme.txt").decode("utf-8")
    if digest(english) != ENGLISH_SHA or "CC BY-ND 4.0" not in readme or "October 9, 2026" not in readme:
        raise ValueError("English edition mismatch")
    ar, ar_notice = numbered(arabic)
    en, en_notice = numbered(english)
    expected = [(index, aya) for index, count, *_ in meta for aya in range(1, count + 1)]
    if list(ar) != expected or list(en) != expected:
        raise ValueError("Ayah alignment mismatch: do not renumber or fill gaps")
    if "Tanzil Quran Text (Uthmani, Version 1.1)" not in ar_notice or "CHANGING IT IS NOT ALLOWED" not in ar_notice:
        raise ValueError("Missing exact Arabic notice")
    if "CC BY-ND 4.0" not in en_notice:
        raise ValueError("Missing English copyright notice")
    # The source files, including their original notices/newlines, stay separate.
    return meta, ar, en, ar_notice, en_notice

def sql(value):
    if isinstance(value, int):
        return str(value)
    return "'" + value.replace("'", "''") + "'"

def statements(meta, ar, en, ar_notice, en_notice, *, license=WORK_LICENSE, attribution_prefix=WORK_ATTRIBUTION_PREFIX, work_title="Quran", source_url="https://tanzil.net/download/"):
    attribution = attribution_prefix + "\n\n" + ar_notice + "\n\n" + en_notice
    yield "-- Local-only reviewed Quran import. NOT an automatic migration."
    yield "-- Preserve original raw source files and copyright blocks alongside this output."
    yield "begin; set local standard_conforming_strings=on;"
    yield "create temporary table quran_surahs (n integer primary key,count integer,title text not null) on commit drop;"
    values = [(i, count, f"{i}. {tname} · {name} · {ename}" if name else f"{i}. {tname} · {ename}") for i, count, tname, name, ename in meta]
    yield "insert into quran_surahs values " + ",".join("(" + ",".join(map(sql, row)) + ")" for row in values) + ";"
    yield "create temporary table quran_ayahs (surah integer,ayah integer,arabic text not null,english text not null,primary key(surah,ayah)) on commit drop;"
    values = [(s, a, ar[(s, a)], en[(s, a)]) for s, a in ar]
    for start in range(0, len(values), 200):
        yield "insert into quran_ayahs values " + ",".join("(" + ",".join(map(sql, row)) + ")" for row in values[start:start+200]) + ";"
    yield """do $$ begin
 if exists(select 1 from public.works where slug='quran') then raise exception 'Quran already exists: compare source before any update';end if;
 if (select count(*) from quran_surahs)<>114 or (select count(*) from quran_ayahs)<>6236 or exists(select 1 from quran_surahs s where s.count<>(select count(*) from quran_ayahs a where a.surah=s.n) or s.count<>(select max(ayah) from quran_ayahs a where a.surah=s.n)) then raise exception 'Invalid Quran alignment';end if;
 if not exists(select 1 from public.categories c join public.category_religions r on r.category_id=c.id where c.slug='quran' and c.parent_id is null and r.religion='Muslim') then raise exception 'Quran catalog category unavailable';end if;
end $$;"""
    yield ("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order,category_id) "
           f"select 'quran',{sql(work_title)},'ar','rtl',{sql(license)},{sql(source_url)},{sql(attribution)},"
           "(select coalesce(max(sort_order),0)+1 from public.works),id from public.categories where slug='quran' and parent_id is null;")
    yield """insert into public.sections(work_id,kind,slug,title,sort_order)
 select w.id,'surah','surah-'||s.n,s.title,s.n from quran_surahs s cross join public.works w where w.slug='quran';
 insert into public.sections(work_id,parent_id,kind,slug,title,sort_order)
 select w.id,s.id,'ayah','ayah-'||a.ayah,'Ayah '||a.ayah,a.ayah from quran_ayahs a
 join public.works w on w.slug='quran' join public.sections s on s.work_id=w.id and s.parent_id is null and s.slug='surah-'||a.surah;
 insert into public.section_texts(section_id,language_code,direction,body)
 select verse.id,n.lang,n.dir,n.body from quran_ayahs a
 join public.works w on w.slug='quran' join public.sections s on s.work_id=w.id and s.parent_id is null and s.slug='surah-'||a.surah
 join public.sections verse on verse.work_id=w.id and verse.parent_id=s.id and verse.slug='ayah-'||a.ayah
 cross join lateral(values('ar','rtl',a.arabic),('en','ltr',a.english))n(lang,dir,body);
 do $$begin
 if (select count(*) from public.sections s join public.works w on w.id=s.work_id where w.slug='quran')<>6350
 or (select count(*) from public.section_texts t join public.sections s on s.id=t.section_id join public.works w on w.id=s.work_id where w.slug='quran')<>12472
 or exists(select 1 from quran_ayahs a join public.works w on w.slug='quran' join public.sections surah on surah.work_id=w.id and surah.parent_id is null and surah.slug='surah-'||a.surah
 join public.sections verse on verse.parent_id=surah.id and verse.work_id=w.id and verse.slug='ayah-'||a.ayah
 join public.section_texts ar on ar.section_id=verse.id and ar.language_code='ar' join public.section_texts en on en.section_id=verse.id and en.language_code='en'
 where ar.body is distinct from a.arabic or en.body is distinct from a.english) then raise exception 'Quran byte preservation failed';end if;
 end $$; commit;"""

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arabic", required=True)
    parser.add_argument("--metadata", required=True)
    parser.add_argument("--english-zip", required=True)
    parser.add_argument("--output", required=True, help="New local SQL file, never a hosted database")
    args = parser.parse_args()
    bundle = source_bundle(args.arabic, args.metadata, args.english_zip)
    output = pathlib.Path(args.output)
    with output.open("x", encoding="utf-8", newline="\n") as file:
        file.write("\n".join(statements(*bundle)) + "\n")
    print("Validated 114 surahs, 6,236 aligned Arabic/English ayahs, exact source checksums and copyright notices.")
    print("Offline SQL only:", output, digest(output.read_bytes()))

if __name__ == "__main__":
    main()
