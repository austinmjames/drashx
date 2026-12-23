#!/usr/bin/env python3
"""Offline, fail-closed research validation of the candidate 1830 Palmyra BOM witness.
No network or database connections. 1921 D&C stays blocked pending a verified transcription.
"""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVIEW = ROOT / 'data/corpus-imports/lds-review.json'
NOTICE = ROOT / 'data/corpus-imports/bomdb-MIT-LICENSE.txt'
COMMIT = 'd220841ee4eef60b3c9008dfba738d5f0a18c80d'
SLUG = 'book-of-mormon-1830'
TITLE = 'Book of Mormon · 1830 Palmyra (modern references)'
SOURCE_URL = f'https://github.com/wordtreefoundation/bomdb/tree/{COMMIT}'
LICENSE_URL = f'https://github.com/wordtreefoundation/bomdb/blob/{COMMIT}/LICENSE.txt'
SOURCE_HASHES = {'data/contents.json': 'bdfc1e6c28f8b9ac84c8add0365c665e3c3ababde41aad4a1987a238452475ef',
                 'data/verses.json': 'f5080be4b578502e55299d4092f89ee9b6ce4dabb7851fcf141918e765a4d688',
                 'LICENSE.txt': '0d141dd65adfce39dbd7144b47ee512d3f768e0eb55e7ed26e6b000ca6a51db0'}
BOOKS = [('1 Nephi','1-nephi',22,618),('2 Nephi','2-nephi',33,779),('Jacob','jacob',7,203),('Enos','enos',1,27),('Jarom','jarom',1,15),('Omni','omni',1,30),('Words of Mormon','words-of-mormon',1,18),('Mosiah','mosiah',29,785),('Alma','alma',63,1975),('Helaman','helaman',16,497),('3 Nephi','3-nephi',30,785),('4 Nephi','4-nephi',1,49),('Mormon','mormon',9,227),('Ether','ether',15,433),('Moroni','moroni',10,163)]
SOURCE_GAPS = {'Alma 9:33'}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check(condition, message):
    if not condition: raise ValueError(message)


def prepare(source):
    for filename, expected in SOURCE_HASHES.items():
        check(digest(source / filename) == expected, f'Source hash mismatch: {filename}')
    j = json.loads((source / 'data/contents.json').read_text())
    refs = json.loads((source / 'data/verses.json').read_text())
    check(j['editions']['1830']['name'] == '1830 Palmyra', 'Wrong historical witness')
    check(len(refs) == 6604 and len({(r['book'],r['chapter'],r['verse']) for r in refs}) == 6604, 'Wrong reference inventory')
    books = []
    for name, slug, n_chapters, n_slots in BOOKS:
        chapters = []
        source_chapters = j['contents'][name]
        check(set(source_chapters) == {str(n) for n in range(1,n_chapters+1)}, f'Wrong chapters: {name}')
        for chapter in range(1,n_chapters+1):
            expected = [r['verse'] for r in refs if r['book']==name and r['chapter']==chapter]
            check(expected == list(range(1,len(expected)+1)), f'Unexpected reference order: {name} {chapter}')
            source_rows = source_chapters[str(chapter)]
            check(set(source_rows) == {f'{name} {chapter}:{v}' for v in expected}, f'Mismatched reference: {name} {chapter}')
            verses=[]
            for v in expected:
                ref=f'{name} {chapter}:{v}'
                text=source_rows[ref]['1830']
                check(isinstance(text,str), f'Malformed text: {ref}')
                check(bool(text.strip()) == (ref not in SOURCE_GAPS), f'Unexpected missing text: {ref}')
                # Do not normalize, reword, or substitute another edition, including whitespace.
                verses.append({'number':v,'text':text if ref not in SOURCE_GAPS else None})
            chapters.append({'number':chapter,'verses':verses})
        check(sum(len(c['verses']) for c in chapters)==n_slots, f'Wrong reference count: {name}')
        books.append({'title':name,'slug':slug,'chapters':chapters})
    bundle={'schemaVersion':1,'slug':SLUG,'title':TITLE,'language':'en','direction':'ltr','edition':'1830 Palmyra first edition','numbering':'Modern LDS reference alignment supplied by BomDB, not original 1830 chapter numbering','sourceCommit':COMMIT,'sourceUrl':SOURCE_URL,'sourceHashes':SOURCE_HASHES,'sourceLicense':'MIT digitization; historical text public domain','licenseUrl':LICENSE_URL,'sourceGaps':sorted(SOURCE_GAPS),'fidelityStatus':'blocked-unverified-transcription','books':books}
    validate(bundle)
    return bundle


def validate(b):
    check(b['schemaVersion']==1 and b['slug']==SLUG and b['title']==TITLE and b['edition']=='1830 Palmyra first edition' and b['language']=='en' and b['direction']=='ltr', 'Wrong bundle identity')
    check(b['sourceCommit']==COMMIT and b['sourceHashes']==SOURCE_HASHES and b['sourceUrl']==SOURCE_URL and b['licenseUrl']==LICENSE_URL, 'Source provenance mismatch')
    check(b['sourceLicense']=='MIT digitization; historical text public domain' and b['numbering']=='Modern LDS reference alignment supplied by BomDB, not original 1830 chapter numbering' and set(b['sourceGaps'])==SOURCE_GAPS and b['fidelityStatus']=='blocked-unverified-transcription','Numbering, license or omission changed')
    check(len(b['books'])==15,'Wrong book inventory')
    total=missing=0
    for book,(title,slug,n_chapters,n_slots) in zip(b['books'],BOOKS):
        check(book['title']==title and book['slug']==slug and len(book['chapters'])==n_chapters,'Book order or chapters changed')
        slots=0
        for c,chapter in enumerate(book['chapters'],1):
            check(chapter['number']==c and bool(chapter['verses']),f'Chapter missing: {title} {c}')
            for v,row in enumerate(chapter['verses'],1):
                ref=f'{title} {c}:{v}'
                check(row['number']==v and set(row)=={'number','text'},f'Invalid verse: {ref}')
                text=row['text']
                check((text is None and ref in SOURCE_GAPS) or (isinstance(text,str) and bool(text.strip()) and ref not in SOURCE_GAPS and '\x00' not in text), f'Unexpected omission or invalid text: {ref}')
                slots+=1
                missing+=text is None
        check(slots==n_slots, f'Wrong book verse count: {title}')
        total+=slots
    check(total==6604 and missing==1,'Unexpected overall coverage')
    return {'books':15,'chapters':239,'referenceSlots':total,'presentVerses':total-missing,'sourceGaps':missing}


def sql_literal(s):
    check('\x00' not in s,'NUL in imported data')
    return "'"+s.replace("'","''")+"'"


def make_fixture_sql():
    # No sacred text or real work slug used. This exercises the same native nested
    # book/chapter and original-English text schema as a later reviewed corpus.
    out=['-- SYNTHETIC QA ONLY. Never apply to a hosted database.', 'begin;', 'set local standard_conforming_strings=on;',
         "insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-lds-historical-fixture','Synthetic historical corpus fixture','en','ltr','public-domain','https://example.invalid/synthetic','Synthetic fixture. Modern reference labels; no religious text.',182050);"]
    books=[('first-book','First sample book',[(1,[(1,'Synthetic English original sentence.'),(2,'Synthetic follow-up sentence.')]),(2,[(1,'Synthetic second chapter.')])]),('second-book','Second sample book',[(1,[(1,'Synthetic distinct book.')])])]
    for i,(slug,title,chapters) in enumerate(books,1):
        out.append('insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) select id,null,\'book\','+sql_literal(slug)+','+sql_literal(title)+f',{i} from public.works where slug=\'qa-lds-historical-fixture\';')
        for number,verses in chapters:
            chslug='chapter-'+str(number)
            body='\n\n'.join(f"{v} {text}" for v,text in verses)
            out.append('with inserted as (insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) select w.id,s.id,\'chapter\','+sql_literal(chslug)+','+sql_literal('Chapter '+str(number))+f',{number} from public.works w join public.sections s on s.work_id=w.id and s.parent_id is null where w.slug=\'qa-lds-historical-fixture\' and s.slug={sql_literal(slug)} returning id) insert into public.section_texts(section_id,language_code,direction,body) select id,\'en\',\'ltr\','+sql_literal(body)+' from inserted;')
    out += ["do $$ begin if (select count(*) from public.sections s join public.works w on w.id=s.work_id where w.slug='qa-lds-historical-fixture')<>5 or (select count(*) from public.section_texts t join public.sections s on s.id=t.section_id join public.works w on w.id=s.work_id where w.slug='qa-lds-historical-fixture')<>3 then raise exception 'Fixture coverage mismatch'; end if; end $$;",'commit;']
    return '\n'.join(out)+'\n'


def reject_real_import():
    status=json.loads(REVIEW.read_text())
    check(status['bookOfMormon']['status']=='blocked' and status['doctrineAndCovenants']['status']=='blocked','Review registry changed; independent approval and new importer required')
    raise ValueError('Corpus import blocked: source fidelity/edition review not approved. No real text SQL can be generated.')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir',type=Path,help='Pinned BomDB checkout; validate review candidate')
    parser.add_argument('--review-json',type=Path,help='Write candidate to an external research directory only; never a repository artifact')
    parser.add_argument('--sql',type=Path,help='Real SQL generation (blocked pending independent fidelity review)')
    parser.add_argument('--fixture-sql',type=Path,help='Write disposable synthetic SQL, no religious text')
    args=parser.parse_args()
    if args.sql:reject_real_import()
    if args.review_json:check(args.source_dir is not None,'Review output requires verified source directory')
    if args.source_dir:
        bundle=prepare(args.source_dir)
        print(json.dumps(validate(bundle)))
        if args.review_json:
            check(not args.review_json.resolve().is_relative_to(ROOT),'Unqualified corpus cannot be written inside repository')
            args.review_json.write_text(json.dumps(bundle,ensure_ascii=False,separators=(',',':'))+'\n')
            print('Research-only unqualified data; do not publish.')
    if args.fixture_sql:args.fixture_sql.write_text(make_fixture_sql());print('Synthetic SQL written; no database connection.')
    if not args.source_dir and not args.fixture_sql:print('Both real LDS corpora remain blocked. Read data/corpus-imports/lds-review.json.')

if __name__=='__main__':main()
