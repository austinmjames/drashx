#!/usr/bin/env python3
"""Align D&C 137/138 to named historical public-domain English excerpts.
These are proposed editorial verse boundaries in older unnumbered witnesses.
A review is mandatory; no modern-source text or new wording is generated."""
import argparse,difflib,gzip,hashlib,json,re,unicodedata
from pathlib import Path

def read_exact(path,h):
 b=Path(path).read_bytes();assert hashlib.sha256(b).hexdigest()==h
 return b.decode("utf-8-sig").replace("\r\n","\n")
def normalize_source(s):
 return " ".join(re.sub(r"\{\d+\}","",s).split())
def extract137(path):
 t=read_exact(path,"83eaf5ac11254ba92527d98355a8e729a574d954423711a79a95722397e2dd08")
 start=t.index("The heavens were opened upon us, and I beheld the celestial kingdom of")
 end=t.index("I saw the Twelve Apostles of the Lamb",start)
 part=t[start:end]
 part=part.replace("    _Revelation_.\n","")
 part=part.replace("[Sidenote: The Salvation of Children.]","")
 return normalize_source(part)
def extract138(path):
 t=read_exact(path,"58a5e982bd1a93f9bde59dfdc3f715c20ba55d4cbf3b311462a2f16d9e5bcb42")
 start=t.index("VISION OF THE REDEMPTION OF THE DEAD. On the third of October")
 start+=len("VISION OF THE REDEMPTION OF THE DEAD. ")
 end=t.index("--_Joseph F. Smith_.",start)
 return normalize_source(t[start:end])
def tokens(x):
 return [re.sub(r"[^a-z0-9]+","",unicodedata.normalize("NFKD",w).lower()) for w in x.split()]
def align(source,units):
 words=source.split();native=tokens(source)
 dxt=[];edges=[0]
 for u in units:
  dxt.extend(tokens(u["body"]));edges.append(len(dxt))
 matcher=difflib.SequenceMatcher(None,native,dxt,autojunk=False)
 links={}
 for a,b,n in matcher.get_matching_blocks():
  for i in range(n):links[b+i]=a+i
 ordered=sorted(links)
 boundaries=[0];contexts=[]
 for edge in edges[1:-1]:
  left=max((j for j in ordered if j<edge),default=None);right=min((j for j in ordered if j>=edge),default=None)
  a=links[left]+1 if left is not None else 0
  b=links[right] if right is not None else len(words)
  # Prefer historical punctuation and closeness to aligned neighbors.
  expected=a if right is None or left is not None and edge-left<=right-edge else b
  legal=[i for i in range(max(a,boundaries[-1]+1),b+1) if i<len(words)]
  if legal:
   chosen=min(legal,key=lambda i:(not bool(re.search(r'[.,:;!?"\']$',words[i-1])),abs(i-expected)))
  else:chosen=min(len(words)-1,max(boundaries[-1]+1,expected))
  if chosen<=boundaries[-1] or chosen>=len(words):raise ValueError("Boundary unresolved; manual review required")
  boundaries.append(chosen);contexts.append({"leftMatchedDistance":edge-left if left is not None else None,"rightMatchedDistance":right-edge if right is not None else None,"candidateRange":[a,b]})
 boundaries.append(len(words))
 results=[]
 for i,u in enumerate(units):
  lo,hi=boundaries[i:i+2];original=" ".join(words[lo:hi])
  assert original
  results.append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeReferenceCandidate":f"DC.{u['chapter']}.{u['unitNumber']}",
                  "originalSpan":original,"wordStart":lo,"wordEnd":hi,
                  "lexicalSimilarity":round(difflib.SequenceMatcher(None,tokens(original),tokens(u["body"]),autojunk=False).ratio(),3),
                  "rightBoundaryReview":contexts[i] if i<len(contexts) else None,"state":"unreviewed-editorial-boundary"})
 assert " ".join(x["originalSpan"] for x in results)==source
 return results
def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument("--history",type=Path,required=True);p.add_argument("--doctrine",type=Path,required=True);p.add_argument("--review",type=Path,required=True);p.add_argument("--output",type=Path,required=True)
 a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True);d=json.load(gzip.open(a.review,"rt"))
 for ch,source,href,attribution in [
  (137,extract137(a.history),"https://www.gutenberg.org/ebooks/47192","History of the Church, vol. 2, historical pp. 380–381; Joseph Smith account January 21, 1836. Project Gutenberg historical edition transcription."),
  (138,extract138(a.doctrine),"https://www.gutenberg.org/ebooks/47109","Joseph F. Smith, Gospel Doctrine, pp. 596–602, reproducing Vision of the Redemption of the Dead, Improvement Era December 1918, pp. 166–170. Project Gutenberg historical edition transcription."),
 ]:
  units=[u for u in d["units"] if u["bookKey"]=="doctrine-and-covenants" and u["chapter"]==ch]
  result=align(source,units)
  data={"state":"unreviewed-editorial-boundary","source":href,"attribution":attribution,"license":"public-domain","chapter":ch,"unitCount":len(result),"fullHistoricalSource":source,"candidates":result}
  (a.output/f"dc-{ch}.excerpt-review.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
  print(ch,len(result),"source spans, lexical similarity",min(x["lexicalSimilarity"] for x in result),"to",max(x["lexicalSimilarity"] for x in result))
if __name__=="__main__":main()
