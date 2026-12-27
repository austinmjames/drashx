import assert from "node:assert/strict";
import { analyticsPreferenceLifetime, makeAnalyticsPreference, readAnalyticsPreference,
  mayAskAboutAnalytics } from "../lib/analytics-privacy";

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
for (const pref of [allow, decline]) {
  assert.equal(readAnalyticsPreference(JSON.stringify(pref),now+analyticsPreferenceLifetime[pref.choice]),null);
  assert.deepEqual(readAnalyticsPreference(JSON.stringify(pref),now+analyticsPreferenceLifetime[pref.choice]-1),pref);
}
assert.equal(readAnalyticsPreference(JSON.stringify({...allow,version:1}),now),null,"an answer to the earlier question does not cover Google's tag");
assert(!JSON.stringify(makeAnalyticsPreference("allow",now)).includes("identifier"));
console.log("Analytics choices expire, and an answer to earlier wording is asked again.");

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
const jar={cookie:""};
Object.defineProperty(globalThis,"document",{configurable:true,value:{get cookie(){return jar.cookie;},set cookie(value:string){jar.cookie=value.split(";")[0];}}});
Object.defineProperty(globalThis,"location",{configurable:true,value:{protocol:"https:"}});
let changes=0;
const unsubscribe=subscribeAnalyticsChoice(()=>{changes++});
try{
  assert.equal(getAnalyticsChoice(),"unselected");
  assert.equal(setAnalyticsChoice("allow"),true);
  assert.equal(getAnalyticsChoice(),"allow");
  assert.equal(setAnalyticsChoice("decline"),true);
  assert.equal(getAnalyticsChoice(),"decline");
  // Safari may clear what the page stored; the cookie still knows, and the store is put back.
  entries.clear();
  assert.equal(getAnalyticsChoice(),"decline");
  entries.set(analyticsPreferenceKey,JSON.stringify(makeAnalyticsPreference("allow",Date.now()+0)));
  jar.cookie="";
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
  for(const name of ["window","document","location"])Reflect.deleteProperty(globalThis,name);
  if(priorNavigator)Object.defineProperty(globalThis,"navigator",priorNavigator);
}
console.log("Analytics preference store stays off with blocked storage and supports local and cross-tab withdrawal.");

// The question stays put while moving between pages, and is not asked during sign-in or acceptance.
for (const path of ["/", "/read/genesis/1", "/projects/a/commentary/genesis/1", "/settings", "/legal/privacy", "/people/someone"]) assert.equal(mayAskAboutAnalytics(path), true, path);
for (const path of ["/login", "/register", "/auth/confirmed", "/join", "/legal/accept", "/account/details"]) assert.equal(mayAskAboutAnalytics(path), false, path);
