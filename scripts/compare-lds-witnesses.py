#!/usr/bin/env python3
"""Comparison only: emit aggregate mismatch counts, never reproduce BYU data."""
import argparse, csv, collections, difflib, json, pathlib, re, subprocess
import hashlib

BOMDB='d220841ee4eef60b3c9008dfba738d5f0a18c80d'
BYU='5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d'

def commit(path):
    return subprocess.check_output(['git','-C',str(path),'rev-parse','HEAD'],text=True).strip()

def compare(bomdb, byu):
    if commit(bomdb)!=BOMDB or commit(byu)!=BYU:raise ValueError('Unpinned source')
    if hashlib.sha256((bomdb/'data/contents.json').read_bytes()).hexdigest()!='bdfc1e6c28f8b9ac84c8add0365c665e3c3ababde41aad4a1987a238452475ef':raise ValueError('Changed BomDB contents')
    if subprocess.check_output(['git','-C',str(byu),'status','--porcelain','--untracked-files=no'],text=True).strip():raise ValueError('Changed BYU tracked files')
    src=json.loads((bomdb/'data/contents.json').read_text())['contents']
    first={ref:t['1830'] for book in src.values() for ch in book.values() for ref,t in ch.items()}
    second=collections.defaultdict(list)
    for f in (byu/'book-of-mormon').glob('*.tsv'):
        with f.open(encoding='utf-8-sig') as s:
            for row in csv.DictReader(s,delimiter='\t',quoting=csv.QUOTE_NONE):
                if row.get('Citation') and row.get('1830') not in ('∅',None):second[row['Citation']].append(' ' if row['1830']=='⌴' else row['1830'])
    word=lambda s:re.findall(r'[a-z]+',s.casefold())
    changes=[]
    for ref,text in first.items():
        if ref not in second:continue
        a,b=word(text),word(''.join(second[ref]))
        if ''.join(a)!=''.join(b):
            difference=sum(j-i+l-k for tag,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if tag!='equal')
            changes.append((ref,difference))
    return {'bomdbReferenceSlots':len(first),'byuReferenceSlots':len(second),'missingReferences':len(set(first)-set(second)),'extraReferences':len(set(second)-set(first)),'letterSequenceDifferences':len(changes),'maxWordEditTokens':max((v for _,v in changes),default=0),'byBook':dict(collections.Counter(ref.rsplit(' ',1)[0] for ref,_ in changes)),'blankOrPunctuationOnly':[ref for ref,text in first.items() if not word(text)]}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bomdb',type=pathlib.Path);parser.add_argument('byu',type=pathlib.Path)
    args=parser.parse_args();print(json.dumps(compare(args.bomdb,args.byu),indent=2))
