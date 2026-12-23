#!/usr/bin/env python3
"""Pinned BYU OpenScripture 1920-only candidate. Emits offline QA data, never connects to a DB."""
import argparse,csv,collections,hashlib,json,subprocess,unicodedata
from pathlib import Path
import sys
sys.dont_write_bytecode=True
from importlib.machinery import SourceFileLoader
legacy=SourceFileLoader('lds_prepare',str(Path(__file__).with_name('prepare-lds-corpora.py'))).load_module()
ROOT=legacy.ROOT
REVIEW=json.loads(legacy.REVIEW.read_text())['bookOfMormon1920']
SLUG='book-of-mormon-1920'
TITLE='Book of Mormon · 1920 edition'
LICENSE='cc-by-4.0'
ATTRIBUTION='Historical 1920 edition (U.S. public domain). BYU OpenScripture transcription, WordCruncher and BYU Office of Digital Humanities, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source revision 5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d; selected 1920 verse tokens only, converted encoded spaces to spaces and formatted numbered paragraphs. Chapter headings and footnotes excluded. Transcription may contain errors; compare printed facsimile https://archive.org/details/bookofmormonacco00bookuoft.'
def check(x,m):legacy.check(x,m)
def prepare(byu,bomdb):
    check(REVIEW['status']=='candidate-local-qa-only' and not REVIEW['publicationApproved'],'Unexpected release status')
    check(subprocess.check_output(['git','-C',str(byu),'rev-parse','HEAD'],text=True).strip()==REVIEW['sourceCommit'],'Incorrect source revision')
    for name,digest in REVIEW['sourceHashes'].items():check(legacy.digest(byu/name)==digest,'Source hash mismatch: '+name)
    check(legacy.digest(bomdb/'data/verses.json')==legacy.SOURCE_HASHES['data/verses.json'],'Changed independent reference inventory')
    refs=json.loads((bomdb/'data/verses.json').read_text())
    actual=collections.defaultdict(list)
    for title,*_ in legacy.BOOKS:
        with (byu/'book-of-mormon'/f'{title}.tsv').open(encoding='utf-8-sig') as f:
            for row in csv.DictReader(f,delimiter='\t',quoting=csv.QUOTE_NONE):
                ref,token=row['Citation'],row['1920']
                if not ref or token=='∅':continue
                check(ref.startswith(title+' ') and isinstance(token,str),'Wrong source token')
                actual[ref].append(' ' if token=='⌴' else token)
    check(set(actual)=={f"{r['book']} {r['chapter']}:{r['verse']}" for r in refs} and len(actual)==6604,'Reference inventory mismatch')
    books=[]
    for name,slug,nchap,nverses in legacy.BOOKS:
        chapters=[]
        for c in range(1,nchap+1):
            rows=[]
            for r in refs:
                if r['book']==name and r['chapter']==c:
                    v=r['verse']; ref=f'{name} {c}:{v}';text=''.join(actual[ref])
                    check(v==len(rows)+1 and any(x.isalpha() for x in text) and not any(unicodedata.category(x)[0]=='C' for x in text),'Invalid verse: '+ref)
                    rows.append({'number':v,'text':text})
            check(rows,'Blank chapter')
            chapters.append({'number':c,'verses':rows})
        check(sum(len(c['verses']) for c in chapters)==nverses,'Wrong per-book inventory')
        books.append({'title':name,'slug':slug,'chapters':chapters})
    return {'slug':SLUG,'title':TITLE,'edition':'1920','language':'en','direction':'ltr','source':REVIEW['candidate'],'license':LICENSE,'attribution':ATTRIBUTION,'books':books}
def sql(bundle):
    L=legacy.sql_literal
    out=['-- OFFLINE LOCAL QA ONLY; explicit hosted data approval and protected QA required.', 'begin;', 'set local standard_conforming_strings=on;', 'insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('+','.join(map(L,[SLUG,TITLE,'en','ltr',LICENSE,bundle['source'],ATTRIBUTION]))+',182051);']
    for i,b in enumerate(bundle['books'],1):
        out.append("insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) select id,null,'book',"+L(b['slug'])+','+L(b['title'])+f',{i} from public.works where slug='+L(SLUG)+';')
        for c in b['chapters']:
            n=c['number'];body='\n\n'.join(f"{r['number']} {r['text']}" for r in c['verses'])
            out.append("with inserted as (insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) select w.id,s.id,'chapter',"+L(f'chapter-{n}')+','+L(f'Chapter {n}')+f',{n} from public.works w join public.sections s on s.work_id=w.id and s.parent_id is null where w.slug='+L(SLUG)+' and s.slug='+L(b['slug'])+" returning id) insert into public.section_texts(section_id,language_code,direction,body) select id,'en','ltr',"+L(body)+' from inserted;')
    out+=["do $$ begin if (select count(*) from public.sections s join public.works w on w.id=s.work_id where w.slug="+L(SLUG)+")<>254 or (select count(*) from public.section_texts t join public.sections s on s.id=t.section_id join public.works w on w.id=s.work_id where w.slug="+L(SLUG)+")<>239 then raise exception '1920 corpus coverage mismatch'; end if; end $$;",'commit;']
    return '\n'.join(out)+'\n'
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('byu',type=Path);p.add_argument('bomdb',type=Path)
    p.add_argument('--bundle',type=Path,required=True);p.add_argument('--sql',type=Path,required=True)
    a=p.parse_args(); b=prepare(a.byu,a.bomdb)
    for dest in [a.bundle,a.sql]:check(not dest.resolve().is_relative_to(ROOT) and not dest.exists(),'Only new external files are allowed')
    a.bundle.write_text(json.dumps(b,ensure_ascii=False,separators=(',',':'))+'\n')
    a.sql.write_text(sql(b))
    print('15 books, 239 chapters, 6604 nonempty verses; offline QA only. Bundle:',legacy.digest(a.bundle),'SQL:',legacy.digest(a.sql))
