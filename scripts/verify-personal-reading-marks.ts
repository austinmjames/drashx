import assert from "node:assert/strict";
import {validateReadingMark,readingMarkKey,orderReadingMarks,type ReadingSourceChapter,type Bookmark,type Highlight} from "../lib/personal-reading-marks";
const d="a".repeat(64),e="b".repeat(64);
const body="בְּרֵאשִׁית 👩‍💻 ἀρχή";
const source:ReadingSourceChapter={book:"genesis",osisPrefix:"Gen",chapter:1,edition:"dxt-2026",verses:[
 {id:"Gen.1.1",original:{body,digest:d},translation:{body:"Beginning",digest:e}},
 {id:"Gen.1.2",original:{body:"א",digest:d},translation:{body:"Second",digest:e}},
 {id:"Gen.1.3",original:{body:"ג",digest:d},translation:null},
]};
const bookmark:Bookmark={kind:"bookmark",book:"genesis",chapter:1,start:"Gen.1.1",end:"Gen.1.3"};
const starts=[...new Intl.Segmenter("und",{granularity:"grapheme"}).segment(body)].map(x=>x.index);
const high:Highlight={kind:"highlight",book:"genesis",chapter:1,start:"Gen.1.1",end:"Gen.1.1",edition:"dxt-2026",layer:"original",startOffset:0,endOffset:starts[1],sourceDigest:d,color:"yellow"};
assert.deepEqual(validateReadingMark(bookmark,source),{ok:true,mark:bookmark});
assert.deepEqual(validateReadingMark(high,source),{ok:true,mark:high});
for(const bad of [
 {...bookmark,book:"exodus"}, {...bookmark,start:"Exod.1.1"}, {...bookmark,end:"Gen.2.1"},
 {...bookmark,start:"Gen.1.3",end:"Gen.1.1"}, {...bookmark,owner:"attacker"}, {...bookmark,start:"Gen.1.99"},
 {...high,edition:"other"}, {...high,sourceDigest:e},{...high,layer:"translation"}, {...high,color:"css:red"},
 {...high,end:"Gen.1.2"},{...high,startOffset:1},{...high,endOffset:1},{...high,startOffset:-1},
 {...high,endOffset:Infinity},{...high,startOffset:0,endOffset:0},{...high,endOffset:body.length+1},
 {...high,body:"<script>bad</script>"},null,[],{kind:"bookmark"}
])assert.equal(validateReadingMark(bad,source).ok,false,JSON.stringify(bad));
const emoji=body.indexOf("👩"),emojiEnd=emoji+"👩‍💻".length;
assert.equal(validateReadingMark({...high,startOffset:emoji,endOffset:emojiEnd},source).ok,true);
for(const offset of [emoji+1,emoji+2,emoji+3,emoji+4])assert.equal(validateReadingMark({...high,startOffset:emoji,endOffset:offset},source).ok,false);
const greek=body.indexOf("α");
assert.equal(validateReadingMark({...high,startOffset:greek,endOffset:greek+1},source).ok,false);
assert.equal(validateReadingMark({...high,startOffset:greek,endOffset:greek+2},source).ok,true);
const stale={...source,verses:source.verses.map(v=>v.id==="Gen.1.1"?{...v,original:{body:body+" changed",digest:"c".repeat(64)}}:v)};
assert.deepEqual(validateReadingMark(high,stale),{ok:false,reason:"stale-source"});
assert.equal(validateReadingMark(bookmark,stale).ok,true);
assert.deepEqual(validateReadingMark(bookmark,{...source,verses:[...source.verses,source.verses[0]]}),{ok:false,reason:"duplicate-source"});
assert.deepEqual(validateReadingMark(bookmark,{...source,verses:[...source.verses,{...source.verses[0],id:"Exod.1.4"}]}),{ok:false,reason:"not-in-chapter"});
assert.deepEqual(validateReadingMark(bookmark,{...source,verses:[...source.verses,{...source.verses[0],id:"Gen.2.4"}]}),{ok:false,reason:"not-in-chapter"});
assert.deepEqual(validateReadingMark(bookmark,{...source,verses:[source.verses[0],source.verses[2],source.verses[1]]}),{ok:false,reason:"not-in-chapter"});
assert.equal(validateReadingMark({...bookmark,start:"Gen.1.0",end:"Gen.1.1a"},{...source,verses:[{...source.verses[0],id:"Gen.1.0"},{...source.verses[0],id:"Gen.1.1a"},source.verses[1]]}).ok,true);
assert.equal(readingMarkKey(high),readingMarkKey({...high,color:"green"}));
assert.notEqual(readingMarkKey(high),readingMarkKey({...high,startOffset:greek,endOffset:greek+2}));
assert.deepEqual(orderReadingMarks([high,{...high,color:"pink"}],source),{ok:false,reason:"duplicate-mark"});
const second:Bookmark={...bookmark,start:"Gen.1.2",end:"Gen.1.2"};
const ordered=orderReadingMarks([second,bookmark,high],source);
assert.deepEqual(ordered,orderReadingMarks([high,second,bookmark],source));
assert.deepEqual(orderReadingMarks(Array(2001).fill(bookmark),source),{ok:false,reason:"limit"});
console.log("Personal reading marks: exact references, chapter scope, Unicode/grapheme boundaries, source/edition staleness, duplicate rejection and deterministic order PASS.");
