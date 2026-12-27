"""OCR location candidates only; never treats OCR as proofread scripture."""
import argparse,gzip,json,re,hashlib
from lxml import etree
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--bbox',type=Path,required=True);p.add_argument('--pdf',type=Path,required=True);p.add_argument('--review',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
a=p.parse_args()
assert hashlib.sha256(a.pdf.read_bytes()).hexdigest()=='5ab8dfe25e7b83fb8587ad95e313e1cf6c330d199ca807b1adebd82f62aa397e', 'Unexpected historical PDF witness'
bbox=a.bbox
src=etree.parse(str(bbox));ns={'x':'http://www.w3.org/1999/xhtml'}
pages=src.xpath('//x:page',namespaces=ns)
data=json.load(gzip.open(a.review,'rt'))
book_pages={'book-of-moses':range(11,38),'book-of-abraham':list(range(39,44))+list(range(46,52)),'joseph-smith-matthew':range(53,56),'joseph-smith-history':range(56,68),'articles-of-faith':[68]}
result={}
for book,page_range in book_pages.items():
 expected=[u for u in data['units'] if u['bookKey']==book]; observed=[]
 for pg in page_range:
  p=pages[pg-1];W=float(p.get('width'))
  body=[w for w in p.xpath('.//x:word',namespaces=ns) if 48<float(w.get('yMin'))<480 and float(w.get('yMax'))-float(w.get('yMin'))>=6]
  bounds=[(float(w.get('xMin')),float(w.get('xMax'))) for w in body]
  mid=min(range(int(W*.42),int(W*.58)),key=lambda x:(sum(l<x<r for l,r in bounds),abs(x-W/2)))
  for col in [0,1]:
   group=sorted([l for l,r in bounds if ((l+r)/2<mid)==(col==0)])
   if not group:continue
   left=group[max(0,int(len(group)*.015))]
   candidates=[]
   for line in p.xpath('.//x:line',namespaces=ns):
    ws=[w for w in line.xpath('./x:word',namespaces=ns) if (((float(w.get('xMin'))+float(w.get('xMax')))/2<mid)==(col==0))]
    if not ws:continue
    ws.sort(key=lambda w:float(w.get('xMin')))
    w=ws[0];t=w.text or '';y=float(w.get('yMin'));x=float(w.get('xMin'));h=float(w.get('yMax'))-y
    m=re.fullmatch(r'(\d{1,3})[.,]',t)
    if m and 48<y<475 and h>=6 and x<left+25 and len(ws)>=2:
     candidates.append({'page':pg,'column':col+1,'x':round(x,2),'y':round(y,2),'number':int(m[1])})
   observed.extend(sorted(candidates,key=lambda x:x['y']))
 seq=[u['unitNumber'] for u in expected];obs=[x['number'] for x in observed]
 # Monotonic longest-common-subsequence alignment; the same printed verse
 # number occurs in different chapters, so these are only OCR candidates.
 dp=[[0]*(len(obs)+1) for _ in range(len(seq)+1)]
 for i in range(len(seq)-1,-1,-1):
  for j in range(len(obs)-1,-1,-1):
   dp[i][j]=max(dp[i+1][j],dp[i][j+1],1+dp[i+1][j+1] if seq[i]==obs[j] else 0)
 mapping={};unmatched=[];i=j=0
 while i<len(seq) and j<len(obs):
  if seq[i]==obs[j] and dp[i][j]==1+dp[i+1][j+1]:
   mapping[expected[i]['ref']]=observed[j];i+=1;j+=1
  elif dp[i+1][j]>dp[i][j+1]:i+=1
  else:j+=1
 for u in expected:
  if u['ref'] not in mapping:unmatched.append(u['ref'])
 result[book]={'expected':len(seq),'candidateCount':len(mapping),'observedTokens':len(obs),'matches':mapping,'unresolved':unmatched,'state':'ocr-location-review-not-transcription'}
 print(book,len(mapping),'/',len(seq),'locations; unresolved',len(unmatched))
result={'source':'https://archive.org/details/pearlofgreatpric0000jose_d8d6','edition':'1929 printing of 1921','state':'OCR location candidates only; original not proofread','books':result}
a.output.write_text(json.dumps(result,indent=2))
