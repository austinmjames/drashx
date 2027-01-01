import assert from "node:assert/strict";
import {activeMentionQuery,mentionChoices,mentionsInBody,parseMentionTargets,reviewTargetHref} from "../lib/personal-review";
import {decodeNotifications,notificationKey,notificationReturn,notificationsHref,parseNotificationQuery,timeAgo} from "../lib/notifications";
const user="22222222-2222-4222-8222-222222222222",a={user_id:user,label:"@editor"};
assert.deepEqual(parseMentionTargets([a]),[a]);assert.equal(parseMentionTargets([a,a]),null);assert.equal(parseMentionTargets([ {...a,label:"@bad\n"} ]),null);assert.deepEqual(mentionsInBody("removed",[a]),[]);assert.deepEqual(activeMentionQuery("Question @ed",12),{query:"@ed",start:9,end:12});assert.equal(activeMentionQuery("foo@example",11),null);assert.deepEqual(mentionChoices([a],"@ED"),[a]);

// The list address keeps only what it understands.
const before="2026-12-20T00:00:00+00:00",uuid="33333333-3333-4333-8333-333333333333";
assert.deepEqual(parseNotificationQuery({}),{tab:"project",scope:"project",attention:false});
assert.deepEqual(parseNotificationQuery({project:"../evil",scope:"project",attention:"yes",before:"not-a-date",beforeKey:"commentary:1"}),{tab:"project",scope:"project",attention:false});
const narrow=parseNotificationQuery({project:"example",scope:"project",attention:"1",before,beforeKey:"article:91"});
assert.deepEqual(narrow,{project:"example",tab:"project",scope:"project",attention:true,before,beforeKey:"article:91"});
assert.deepEqual(parseNotificationQuery(Object.fromEntries(new URL(notificationsHref(narrow),"https://drashx.com").searchParams)),narrow);
assert.equal(notificationsHref({tab:"project",scope:"project",attention:false}),"/review");assert.equal(notificationsHref({project:"example",tab:"project",scope:"all",attention:false}),"/review?project=example&scope=all");
// Two tabs (#727): Social always covers everything, needs no attention, and an older link to a type opens the tab that has it.
assert.deepEqual(parseNotificationQuery({project:"example",tab:"social",scope:"project",attention:"1",type:"mention",only:"7"}),{project:"example",tab:"social",scope:"all",attention:false,only:7});
assert.equal(notificationsHref({project:"example",tab:"social",scope:"all",attention:true}),"/review?project=example&tab=social");
for(const [type,tab] of [["reply","project"],["mention","project"],["update","social"],["comment","social"],["status","social"]] as const){const q=parseNotificationQuery({type});assert.equal(q.tab,tab);assert.equal(q.type,type);}
assert.equal(parseNotificationQuery({tab:"project",type:"status"}).type,undefined);assert.equal(parseNotificationQuery({tab:"other"}).tab,"project");
for(const bad of ["commentary:0","commentary:1x","update:12","other:1","article:"+uuid,"",null,7])assert.equal(notificationKey(bad),null);
assert.equal(notificationKey("update:"+uuid),"update:"+uuid);
const filtered=parseNotificationQuery({project:"example",scope:"all",unread:"1",type:"mention",person:user,only:"7"});
assert.deepEqual(filtered,{project:"example",tab:"project",scope:"all",attention:false,unread:true,type:"mention",person:user,only:7});
assert.deepEqual(parseNotificationQuery(Object.fromEntries(new URL(notificationsHref(filtered),"https://drashx.com").searchParams)),filtered);
assert.equal(parseNotificationQuery({project:"example",scope:"project",only:"7"}).only,undefined);
assert.deepEqual(parseNotificationQuery({resolved:"1"}),{tab:"project",scope:"project",attention:false,resolved:true});assert.equal(notificationsHref(parseNotificationQuery({resolved:"1"})),"/review?resolved=1");
assert.equal(parseNotificationQuery({resolved:"1",attention:"1"}).resolved,undefined);assert.equal(parseNotificationQuery({resolved:"1",tab:"social"}).resolved,undefined);
assert.deepEqual(parseNotificationQuery({unread:"yes",type:"likes",person:"me",only:"../x"}),{tab:"project",scope:"project",attention:false});

// Coming back lands on the reply that was opened, and nowhere else.
const back=notificationsHref(narrow,{key:"commentary:2"});
assert.equal(notificationReturn(back,"commentary",2),back);
for(const [raw,kind,id] of [[back,"commentary",3],[back,"article",2],["//evil.test/review#notification-commentary-2","commentary",2],["/reviewer#notification-commentary-2","commentary",2],["/review","commentary",2]] as const)assert.equal(notificationReturn(raw,kind,id),undefined);
assert.equal(notificationReturn("/review?evil=1#notification-commentary-2","commentary",2),"/review#notification-commentary-2");
const url=new URL(reviewTargetHref({reply_id:2,commentary_id:3,project_slug:"example",book_slug:"genesis",chapter_number:4,verse_number:5},back)!,"https://drashx.com");
assert.equal(url.pathname,"/projects/example/commentary/genesis/4");assert.equal(url.searchParams.get("reply"),"2");assert.equal(url.searchParams.get("commentary"),"3");assert.equal(url.searchParams.get("reviewReturn"),back);assert.equal(url.hash,"#verse-number-5");

// One unreadable row fails the whole page; it is never shown as empty.
const reply={key:"commentary:2",kind:"commentary",project_id:1,project_title:"Example",item_title:"Note",book_title:"Genesis",chapter_number:4,verse_number:5,author_id:user,snippet:"Why?",created_at:before,unread:true,resolved:true,mentioned:false,direct_reply:true};
const update={...reply,key:"update:"+uuid,kind:"update",item_title:"News",book_title:null,chapter_number:null,verse_number:null,author_id:null,snippet:null,resolved:false,unread:false,direct_reply:false};
const counts={waiting:3,waiting_project:2,waiting_social:1,waiting_elsewhere:1};
const page=decodeNotifications({items:[reply,update],...counts,people:[{id:user,project_id:1},{id:"bad"}],projects:[{id:1,title:"Example"},{id:-1,title:"x"}]})!;assert.deepEqual([page.waiting,page.elsewhere],[{project:2,social:1},1]);assert.deepEqual(page.projects,[{id:1,title:"Example"}]);assert.deepEqual(page.people,[{id:user,projectId:1}]);
assert.deepEqual(page.items.map(i=>[i.place,i.unread,i.resolved,i.toMe]),[["Genesis 4:5",true,true,true],[null,false,false,false]]);
for(const bad of [null,{items:[]},{items:[reply],...counts,waiting:-1,people:[],projects:[]},{items:[reply,reply],...counts,people:[],projects:[]},{items:[{...reply,key:"article:2"}],...counts,people:[],projects:[]},{items:[{...reply,created_at:"soon"}],...counts,people:[],projects:[]},{items:[{...reply,snippet:null}],...counts,people:[],projects:[]},{items:[reply],...counts},{items:[],waiting:0,people:[],projects:[]},{items:[],...counts,waiting_elsewhere:-1,people:[],projects:[]}])assert.equal(decodeNotifications(bad),null);
const at=Date.parse("2026-12-26T12:00:00Z");
for(const [iso,shown] of [["2026-12-26T11:59:30Z","just now"],["2026-12-26T11:28:00Z","32 min ago"],["2026-12-26T09:00:00Z","3 hr ago"],["2026-12-25T10:00:00Z","1 day ago"],["2026-12-24T10:00:00Z","last Thursday"],["2026-12-19T10:00:00Z","1 week ago"],["2026-12-10T10:00:00Z","2 weeks ago"],["2026-11-01T10:00:00Z","Nov 1, 2026"],["2026-12-26T12:05:00Z","just now"]])assert.equal(timeAgo(iso,at,"UTC"),shown);
console.log("Mention selection, notification address, exact return and decoding passed.");

// Followed public statuses have no project, exist only while the capability is enabled, and use UUID keys (#657).
const status={...reply,key:"status:"+uuid,kind:"status",project_id:null,project_slug:null,project_title:"",item_title:"Public author",author_id:user,snippet:"A new status",resolved:false,mentioned:false,direct_reply:false};
const statusEnvelope={items:[status],...counts,status_enabled:true,people:[{id:user,project_id:null,public_name:"Public author"}],projects:[]};
const statusPage=decodeNotifications(statusEnvelope)!;
assert.equal(statusPage.statusAvailable,true);
assert.equal(statusPage.items[0].projectId,null);
assert.equal(statusPage.items[0].snippet,"A new status");
assert.deepEqual(statusPage.people,[{id:user,projectId:null,publicName:"Public author"}]);
assert.deepEqual(statusPage.projects,[]);
assert.equal(page.statusAvailable,false,"legacy response safely hides the new filter");
assert.equal(notificationKey(status.key),status.key);
assert.equal(notificationKey("status:1"),null);
assert.equal(decodeNotifications({...statusEnvelope,status_enabled:false}),null);
for(const bad of [{...status,project_id:1},{...status,project_slug:"unexpected"},{...status,project_title:"unexpected"},{...status,author_id:null},{...status,snippet:null},{...status,resolved:true},{...status,mentioned:true},{...status,direct_reply:true}])assert.equal(decodeNotifications({...statusEnvelope,items:[bad]}),null);
const statusQuery=parseNotificationQuery({type:"status",before,beforeKey:status.key});
assert.equal(statusQuery.type,"status");assert.equal(statusQuery.beforeKey,status.key);
assert.deepEqual(parseNotificationQuery(Object.fromEntries(new URL(notificationsHref(statusQuery),"https://drashx.com").searchParams)),statusQuery);
console.log("Followed-status notification flag, global author, row validation and cursor passed.");

// Followed status uses validated public artwork only. Legacy/project rows ignore a status look.
const defaultLook={"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","sidelocks":"none","beard":"none","mustache":"none","beardColor":"brown","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","lipColor":"none","glasses":"none","glassesColor":"ink","glassesSecond":"ink","hat":"none","hatColor":"ink","hatSecond":"gray","outfit":"sweater","outfitColor":"blue","outfitSecond":"white","necklace":"none","ears":"none","extra":"none","background":"gray"};
const statusWithLook = (avatar_look: unknown) => decodeNotifications({...statusEnvelope,items:[{...status,avatar_look}]})!.items[0].statusAvatar;
assert.equal(statusWithLook(defaultLook)?.hair,"tousled");
assert.equal(statusWithLook(defaultLook)?.outfit,"sweater");
for(const malformed of [null,"bad",[]])assert.equal(statusWithLook(malformed),undefined);
assert.equal(statusWithLook({...defaultLook,hat:"not-a-hat"})?.hat,"none");
assert.equal(statusWithLook({...defaultLook,hat:"not-a-hat"})?.hair,"tousled");
assert.equal(decodeNotifications({items:[{...reply,avatar_look:defaultLook}],...counts,people:[],projects:[]})!.items[0].statusAvatar,undefined);
console.log("Followed-status public avatar validation and legacy isolation passed.");
