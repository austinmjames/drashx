import assert from "node:assert/strict";
import { analyticsPreferenceLifetime, makeAnalyticsPreference, readAnalyticsPreference,
  canUsePublicAnalytics, mayAskAboutAnalytics, publicAnalyticsPage } from "../lib/analytics-privacy";

const now=1_800_000_000_000;
const allow=makeAnalyticsPreference("allow",now);
const decline=makeAnalyticsPreference("decline",now);
for (const [label,pref] of [["accepted",allow],["declined",decline]] as const) {
  assert.deepEqual(readAnalyticsPreference(JSON.stringify(pref), now+1),pref,label);
}
for (const value of [null,"[]","{}",'"allow"',"{broken",JSON.stringify({...allow,version:0}),
  JSON.stringify({...allow,chosenAt:now+10}),JSON.stringify({...allow,chosenAt:"future"}),
  JSON.stringify({...allow,choice:true}),JSON.stringify({...allow,chosenAt:0}),"a".repeat(300)]) {
  assert.equal(readAnalyticsPreference(value,now),null);
}
assert.equal(readAnalyticsPreference(JSON.stringify(allow),now+analyticsPreferenceLifetime),null);
assert.deepEqual(readAnalyticsPreference(JSON.stringify(allow),now+analyticsPreferenceLifetime-1),allow);
assert.equal(canUsePublicAnalytics(null,"home",false),false);
assert.equal(canUsePublicAnalytics(decline,"home",false),false);
assert.equal(canUsePublicAnalytics(allow,null,false),false);
assert.equal(canUsePublicAnalytics(allow,"home",true),false);
assert.equal(canUsePublicAnalytics(allow,"home",false),true);
assert.equal(publicAnalyticsPage("/read/1-samuel/1"),"public_reader");
for(const url of ["/account","/projects/example","/projects/example/commentary/genesis/1","/api/export",
  "/browse/secret","/read/genesis/1?v=3","/read/genesis/1#chapter","/read/a@b/1","/u/someone","/login?next=/",
  "//drashx.com/","/browse%2Fsecret","/api/search","/share/verse/genesis/1/1","/help/user-guide?search=note"]) {
  assert.equal(publicAnalyticsPage(url),null,url);
}
assert(!JSON.stringify(makeAnalyticsPreference("allow",now)).includes("identifier"));
console.log("Analytics defaults off, rejects stale choices, honors privacy signals, and only uses fixed public page labels.");

import { getAnalyticsChoice, setAnalyticsChoice, subscribeAnalyticsChoice } from "../lib/analytics-preference-store";
import { analyticsPreferenceKey } from "../lib/analytics-privacy";
assert.equal(getAnalyticsChoice(),"unselected");
assert.equal(setAnalyticsChoice("allow"),false);
const fake = new EventTarget();
const entries = new Map<string,string>();
const priorNavigator = Object.getOwnPropertyDescriptor(globalThis,"navigator");
const store = {
  getItem(key:string){ return entries.get(key) ?? null; },
  setItem(key:string,value:string){ entries.set(key,value); },
};
Object.defineProperty(globalThis,"window",{configurable:true,value:Object.assign(fake,{localStorage:store})});
Object.defineProperty(globalThis,"navigator",{configurable:true,value:{globalPrivacyControl:false}});
let changes=0;
const unsubscribe=subscribeAnalyticsChoice(()=>{changes++});
try{
  assert.equal(getAnalyticsChoice(),"unselected");
  assert.equal(setAnalyticsChoice("allow"),true);
  assert.equal(getAnalyticsChoice(),"allow");
  assert.equal(setAnalyticsChoice("decline"),true);
  assert.equal(getAnalyticsChoice(),"decline");
  entries.set(analyticsPreferenceKey,JSON.stringify(makeAnalyticsPreference("allow")));
  fake.dispatchEvent(Object.assign(new Event("storage"),{key:analyticsPreferenceKey}));
  assert.equal(changes,3);
  assert.equal(getAnalyticsChoice(),"allow");
  Object.defineProperty(globalThis,"navigator",{configurable:true,value:{globalPrivacyControl:true}});
  assert.equal(getAnalyticsChoice(),"protected");
  assert.equal(setAnalyticsChoice("allow"),false);
  assert.equal(setAnalyticsChoice("decline"),true);
  Object.defineProperty(globalThis,"navigator",{configurable:true,value:{globalPrivacyControl:false}});
  assert.equal(getAnalyticsChoice(),"decline");
  Object.defineProperty(fake,"localStorage",{configurable:true,get(){throw new Error("Blocked storage");}});
  assert.equal(getAnalyticsChoice(),"unselected");
  assert.equal(setAnalyticsChoice("allow"),false);
  assert.equal(setAnalyticsChoice("decline"),false);
  assert.equal(getAnalyticsChoice(),"decline");
}finally{
  unsubscribe();
  Reflect.deleteProperty(globalThis,"window");
  if(priorNavigator)Object.defineProperty(globalThis,"navigator",priorNavigator);
}
console.log("Analytics preference store stays off with blocked storage and supports local and cross-tab withdrawal.");

// The question stays put while moving between pages, and is not asked during sign-in or acceptance.
for (const path of ["/", "/read/genesis/1", "/projects/a/commentary/genesis/1", "/settings", "/legal/privacy", "/people/someone"]) assert.equal(mayAskAboutAnalytics(path), true, path);
for (const path of ["/login", "/register", "/auth/confirmed", "/join", "/legal/accept", "/account/details"]) assert.equal(mayAskAboutAnalytics(path), false, path);
