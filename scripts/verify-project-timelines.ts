import assert from 'node:assert/strict';
import {decodeTimeline,emptyEvent,fromCatalog,sortedTimeline,timelineDate,validEvents,validTimelineEvent} from '../lib/project-timelines';
const id='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222';
const e={...emptyEvent(id),title:'תורה λόγος',startYear:-586,endYear:-586,approximate:true};
assert(validTimelineEvent(e));assert.match(timelineDate(e,'modern'),/586 BCE/);assert.match(timelineDate(e,'hebrew'),/proleptic estimate/);assert.match(timelineDate({...e,startYear:null,endYear:null,hebrewYear:5787},'hebrew'),/5787 AM \(entered Hebrew year/);
assert.equal(timelineDate({...e,startYear:null,endYear:null},'modern'),'Undated');assert(!validTimelineEvent({...e,startYear:0}));assert(!validTimelineEvent({...e,endYear:-600}));assert(!validTimelineEvent({...e,hebrewYear:0}));assert(!validTimelineEvent({...e,catalogId:'invented'}));assert(!validEvents([e,e]));assert(!validEvents([e,{...e,id:id2,unexpected:'field'}]));
const c=fromCatalog(id2,'timeline:jerusalem-first-temple')!;assert.equal(c.startYear,-587);assert.equal(c.endYear,-586);assert(c.approximate);assert.equal(fromCatalog(id2,'narrative:0')?.startYear,null);assert.equal(fromCatalog(id2,'bad'),null);assert.equal(sortedTimeline([e,c])[0].id,id2);assert(decodeTimeline({id,title:'Timeline',revision:1,events:[e,c]}));assert.equal(decodeTimeline({id,title:'Timeline',revision:0,events:[]}),null);
console.log('Project timelines validation, explicit date uncertainty, catalog provenance and chronological sorting PASS');
