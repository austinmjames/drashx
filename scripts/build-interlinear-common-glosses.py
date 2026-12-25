# Build only the independently authored STEP Bible Gloss column, never the
# TBESH Meaning/definitions column (which requires separate permission).
# Fetch the official files from the pinned source and save locally as
# TBESH.txt and TBESG.txt; this script never fetches data at app runtime.
# https://github.com/STEPBible/STEPBible-Data/tree/5de0a47f35f0fc13dfe1430d104e5db8a4285f9c/Lexicons
# CC BY 4.0: STEP Bible / Tyndale House Cambridge; docs/ATTRIBUTION.md.
import pathlib,re,json,hashlib,collections,sys
assert len(sys.argv)==3, "usage: python scripts/build-interlinear-common-glosses.py SOURCE_DIRECTORY OUTPUT_JSON"
BASE=pathlib.Path(sys.argv[1])
expected={
    'TBESH.txt':'848eef2ac16753a43694897dbb9e8f266725e7cc9da4809f367ee5b990f05dbb',
    'TBESG.txt':'734a5b64a1152f67604bf09d32f15c0ba537151961752fcf168087b41b4d93ea',
}
for file,digest in expected.items():
    if hashlib.sha256((BASE/file).read_bytes()).hexdigest()!=digest:
        raise ValueError('Source digest mismatch: '+file)

rows=collections.defaultdict(list)
stats=collections.Counter()
def normalize(s):
    s=' '.join(s.split())
    # A colon in the source marks a narrower sense of the preceding headword.
    # Remove alternate list items, not individual characters or partial words.
    s=re.split(r'[:;,/]',s,maxsplit=1)[0].strip()
    if not s or len(s)>30 or len(s.split())>4 or not re.fullmatch(r"[A-Za-z][A-Za-z' -]*",s):
        return None
    return s
for file,prefix in [('TBESH.txt','H'),('TBESG.txt','G')]:
    p=BASE/file
    for i,line in enumerate(p.read_text(encoding='utf-8-sig').splitlines()):
        c=line.split('\t')
        if len(c)<7: continue
        m=re.fullmatch(r'('+prefix+r')(\d{4})([a-z]?)',c[0])
        if not m: continue
        num=int(m.group(2))
        if not 1<=num<=(8674 if prefix=='H' else 5624): continue
        # Do not confuse proper name components with independent headwords.
        if ' = a Part of' in c[1] or ' = a Form of' in c[1]: continue
        gloss=normalize(c[6])
        if not gloss: continue
        key=prefix+str(num)
        # Standard eStrong first, then an explicit primary 'a' extension.
        rank=0 if not m.group(3) else 1 if m.group(3)=='a' else 2
        rows[key].append((rank,i,gloss))
        stats[prefix]+=1
# Known base Strong's gloss source has established common equivalent; H0853
# source marker is [Obj.], expanded for readability. H7225 uses source's
# first: beginning alternative instead of bare headword 'first'.
overrides={'H853':'object marker','H7225':'beginning','H776':'earth'}
# H776 earth is Strong 1890 public-domain meaning, not from STEP gloss.
glosses={}
for key, candidates in rows.items():
    rank=min(c[0] for c in candidates)
    if rank==2: continue # no known primary base or primary extension.
    candidates=[c for c in candidates if c[0]==rank]
    candidates.sort(key=lambda c:c[1])
    glosses[key]=candidates[0][2]
glosses.update(overrides)
p=pathlib.Path(sys.argv[2]); p.write_text(json.dumps(glosses,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
print('entries',len(glosses), 'hebrew',sum(x.startswith('H') for x in glosses),'greek',sum(x.startswith('G') for x in glosses),'size',p.stat().st_size)
for k in ('H430','H1254','H7225','H853','H8064','H776','G746','G2316','G3056'):
 print(k,glosses.get(k))
for f in ['TBESH.txt','TBESG.txt']:
 print(f,hashlib.sha256((BASE/f).read_bytes()).hexdigest())
