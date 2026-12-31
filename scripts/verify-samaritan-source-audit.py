"""Validate a research-only source packet, never an import authorization."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
PACKET = ROOT / 'docs/research/samaritan-source-audit-v0.1.json'
DATA = ROOT / 'data/texts/tanakh'
BOOKS = {'Gen': 'genesis', 'Exod': 'exodus', 'Lev': 'leviticus',
         'Num': 'numbers', 'Deut': 'deuteronomy'}

def normalize(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', s)
                if not unicodedata.combining(c))
    return re.sub(r'\s+', ' ', s.replace('־', ' ').replace('׀', '').replace('׃', '')).strip()

def validate(p):
    assert p['ticket'] == 'AUS-138' and p['ingestApproved'] is False
    catalog = p['sourceCatalog']
    alt = {'Gen': 'gall1914-genesis', 'Exod': 'gall1914-exodus', 'Lev': 'gall1915-leviticus', 'Num': 'gall1916-numbers', 'Deut': 'gall1918-deuteronomy'}
    assert set(catalog) == {'gall1918', 'mt', 'heid1896', *alt.values()}
    assert catalog['mt']['license'] == 'CC-BY-4.0' and 'openscriptures/morphhb' in catalog['mt']['credit']
    assert all(catalog[k]['editionYear'] < 1931 for k in catalog if k != 'mt')
    refmap = {}
    for name in BOOKS.values():
        for v in json.loads((DATA / (name + '.json')).read_text())['verses']:
            refmap[v['osisId']] = v['original']
    records = p['variantRecords']
    assert len(records) == 50 and len({r['id'] for r in records}) == 50
    assert Counter(r['osisRef'].split('.')[0] for r in records) == {'Gen': 26, 'Exod': 7, 'Lev': 5, 'Num': 3, 'Deut': 9}
    for r in records:
        ref = r['osisRef']
        assert r['canonicalVersification'] == 'DrashX MT'
        assert r['scope'] in {'phrase', 'insertion-incipit-after-anchor', 'expanded-verse-excerpt'}
        assert r['type'] in {'wording', 'addition', 'spelling', 'word_order'}
        assert r['review']['mainTextVisualFirstPass'] is True
        assert r['review']['independentReviewer'] is False and r['review']['ingestApproved'] is False
        assert r['mtFragment'] and r['gallFragment'] and normalize(r['mtFragment']) != normalize(r['gallFragment'])
        assert normalize(r['mtFragment']) in normalize(refmap[ref]), ref
        assert all(x in refmap for x in r.get('relatedOsisRefs', []))
        for fragment in (r['mtFragment'], r['gallFragment']):
            assert not any(unicodedata.category(c) in {'Cc', 'Cf'} for c in fragment)
            assert all(c == ' ' or '\u05d0' <= c <= '\u05ea' for c in fragment)
        by_id = Counter(s['sourceId'] for s in r['sources'])
        assert by_id['gall1918'] >= 1 and by_id['mt'] == 1
        alternate = alt[ref.split('.')[0]]
        assert by_id[alternate] == by_id['gall1918']
        assert set(by_id) == {'gall1918', alternate, 'mt'}
        assert r['review']['alternatePrintScanFirstPass'] is True
        assert sorted(x['printedPage'] for x in r['sources'] if x['sourceId'] == alternate) == sorted(x['printedPage'] for x in r['sources'] if x['sourceId'] == 'gall1918')
        for s in r['sources']:
            k = s['sourceId']
            if k == 'mt':
                assert s['osisRef'] == ref
                assert s['sourcePath'] == 'data/texts/tanakh/' + BOOKS[ref.split('.')[0]] + '.json'
                assert s['originalSha256'] == hashlib.sha256(refmap[ref].encode()).hexdigest(), ref
            else:
                assert s['layer'] == 'main-text' and s['gallReference']
                assert 1 <= s['pdfPage'] <= catalog[k]['pdfPages']
                expected = {'gall1918': 562-s['pdfPage'], 'gall1914-genesis': 203-s['pdfPage'], 'gall1914-exodus': s['pdfPage']+110, 'gall1915-leviticus': s['pdfPage']+204, 'gall1916-numbers': s['pdfPage']+262, 'gall1918-deuteronomy': 483-s['pdfPage']}
                assert s['printedPage'] == expected[k]
                assert s['locatorUrl'] == catalog[k]['download'] + '#page=' + str(s['pdfPage'])
        if r['scope'] != 'phrase':
            assert r['type'] == 'addition' and 'complete' in r['description']
        if 'numericComparison' in r:
            x = r['numericComparison']
            assert x['unit'] == 'years' and all(isinstance(x[k], int) and x[k] > 0 for k in ['mt','gall']) and x['mt'] != x['gall']
    nums = {r['osisRef']: r['numericComparison'] for r in records if 'numericComparison' in r}
    assert len(nums) == 24
    for mode in ['mt','gall']:
        for a,b,c in [(18,19,20),(25,26,27),(28,30,31)]:
            assert nums[f'Gen.5.{a}'][mode] + nums[f'Gen.5.{b}'][mode] == nums[f'Gen.5.{c}'][mode]
    assert {m['book'] for m in p['marqahExcerpts']} == {'I','II','IV'}
    assert len(p['marqahExcerpts']) == 3
    for m in p['marqahExcerpts']:
        assert m['sourceId'] == 'heid1896'
        assert m['review']['ingestApproved'] is False and m['review']['independentAramaicReview'] is False
        assert m['nativeIncipit'] and m['englishDraft'] and 'German intermediary' in m['translationMethod']
        assert m['nativePdfPages'] == [n+46 for n in m['nativePrintedPages']]
        assert m['germanPdfPages'] == [n+170 for n in m['germanPrintedPages']]
        assert all(x in refmap for x in m['relatedOsisRefs'])
    assert p['marqahSourceCoverage']['completeness'].startswith('partial')
    excluded = {s['id'] for s in p['excludedSources']}
    assert excluded == {'dt-ucph-sp','tal-florentin-2024','sword-sp','sword-spvar','tsedaka-sullivan-2013','macdonald-1963'}
    assert not excluded.intersection(catalog)
    return Counter(r['type'] for r in records)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--scan-dir', type=Path, help='Optional directory with pinned public historical source PDFs; no network requests.')
    args = parser.parse_args()
    packet = json.loads(PACKET.read_text())
    print('50 variant records, all 5 books; 24 chronology comparisons; 3 partial Marqah excerpts; all import holds:', validate(packet))
    if args.scan_dir:
        for key,name in {'gall1918':'Gall_PS.pdf','gall1914-genesis':'Gall1.pdf','gall1914-exodus':'derhebris00gall.pdf','gall1915-leviticus':'derhebrische00gall.pdf','gall1916-numbers':'derhebr00gall.pdf','gall1918-deuteronomy':'derhebrischep00gall.pdf','heid1896':'heid3.pdf'}.items():
            path = args.scan_dir / name
            source = packet['sourceCatalog'][key]
            assert path.stat().st_size == source['bytes']
            assert hashlib.sha256(path.read_bytes()).hexdigest() == source['sha256']
        print('All 7 downloaded facsimile byte counts and SHA-256 digests match.')
