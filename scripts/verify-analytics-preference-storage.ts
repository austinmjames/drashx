import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  getAnalyticsChoice, setAnalyticsChoice, subscribeAnalyticsChoice,
} from "../lib/analytics-preference-store";
import { analyticsPreferenceKey, makeAnalyticsPreference } from "../lib/analytics-privacy";

const values = new Map<string, string>();
const browser = new EventTarget();
const sessionValues = new Map<string,string>();
Object.defineProperty(browser, "sessionStorage", { value: {
  getItem: (key:string)=>sessionValues.get(key)??null,
  setItem: (key:string,value:string)=>{sessionValues.set(key,value);},
  removeItem: (key:string)=>{sessionValues.delete(key);},
} });
class FakeChannel extends EventTarget {
  static readonly peers = new Set<FakeChannel>();
  constructor(readonly name:string) {
    super();
    FakeChannel.peers.add(this);
  }
  postMessage(data:unknown) {
    for (const peer of FakeChannel.peers)
      if (peer !== this && peer.name === this.name) peer.dispatchEvent(new MessageEvent("message",{data}));
  }
  close(){ FakeChannel.peers.delete(this); }
}
Object.defineProperty(browser,"BroadcastChannel",{value:FakeChannel});
const require = createRequire(import.meta.url);
const freshStore = () => {
  const path = require.resolve("../lib/analytics-preference-store.ts");
  delete require.cache[path];
  return require(path) as typeof import("../lib/analytics-preference-store");
};
let blockedReads = false;
let blockedWrites = false;
let blockedRemoval = false;
Object.defineProperty(browser, "localStorage", { value: {
  getItem(key: string) {
    if (blockedReads) throw Error("Storage reads unavailable");
    return values.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    if (blockedWrites) throw Error("Storage writes unavailable");
    values.set(key, value);
  },
  removeItem(key: string) {
    if (blockedRemoval) throw Error("Storage removal unavailable");
    values.delete(key);
  },
} });
Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
// The cookie copy is tested on its own; here every browser refuses cookies.
Object.defineProperty(globalThis, "document", { configurable: true, value: { get cookie() { return ""; }, set cookie(_value: string) {} } });
Object.defineProperty(globalThis, "location", { configurable: true, value: { protocol: "https:" } });
const browserPrivacy = { globalPrivacyControl: false };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: browserPrivacy });
function changeStorage(key: string | null) {
  const ev = new Event("storage");
  Object.defineProperty(ev, "key", { value: key });
  browser.dispatchEvent(ev);
}

assert.equal(getAnalyticsChoice(), "unselected");
blockedReads = true;
assert.equal(getAnalyticsChoice(), "unselected");
blockedReads = false;
// A new document sees a readable, previously allowed choice; it must not
// resume collection while the browser is refusing consent updates.
values.set(analyticsPreferenceKey,JSON.stringify(makeAnalyticsPreference("allow")));
blockedWrites = true;
assert.equal(freshStore().getAnalyticsChoice(),"decline");
assert.equal(JSON.parse(values.get(analyticsPreferenceKey)!).choice,"allow");
blockedWrites = false;
values.clear();

const updates: string[] = [];
const peer = new FakeChannel("drashx:analytics-withdrawal");
const broadcasts: unknown[] = [];
peer.addEventListener("message",(event)=>broadcasts.push((event as MessageEvent).data));
const stop = subscribeAnalyticsChoice(() => updates.push(getAnalyticsChoice()));
try {
  blockedWrites = true;
  assert.equal(setAnalyticsChoice("allow"), false);
  assert.equal(getAnalyticsChoice(), "decline");
  assert.equal(values.has(analyticsPreferenceKey), false);
  assert.deepEqual(updates, ["decline"]);

  blockedWrites = false;
  assert.equal(setAnalyticsChoice("allow"), true);
  assert.equal(getAnalyticsChoice(), "allow");

  blockedWrites = blockedRemoval = true;
  assert.equal(setAnalyticsChoice("decline"), false);
  assert.equal(JSON.parse(values.get(analyticsPreferenceKey)!).choice, "allow",
    "simulate a stale saved allowance when storage is completely read-only");
  assert.equal(getAnalyticsChoice(), "decline");
  assert.deepEqual(broadcasts,["decline"],"only a failed withdrawal broadcasts denial");
  browser.dispatchEvent(new Event("pageshow"));
  browser.dispatchEvent(new Event("focus"));
  changeStorage(analyticsPreferenceKey);
  assert.deepEqual(updates.slice(-4), ["decline", "decline", "decline", "decline"]);

  // Restore storage access without silently treating a failed withdrawal as opt-in.
  blockedWrites = blockedRemoval = false;
  assert.equal(freshStore().getAnalyticsChoice(),"decline");
  assert.equal(setAnalyticsChoice("decline"), true);
  const before = updates.length;
  changeStorage("other-settings");
  assert.equal(updates.length, before);
  values.set(analyticsPreferenceKey, JSON.stringify(makeAnalyticsPreference("allow")));
  changeStorage(analyticsPreferenceKey);
  assert.equal(updates.at(-1), "allow");
  peer.postMessage("allow");
  assert.equal(updates.at(-1), "allow", "messages cannot turn on analytics");
  peer.postMessage("decline");
  assert.equal(updates.at(-1), "decline", "a withdrawal in another tab stops this tab");
  assert.equal(freshStore().getAnalyticsChoice(), "decline");
  assert.equal(setAnalyticsChoice("allow"),true,"new explicit permission can be saved");
  browserPrivacy.globalPrivacyControl = true;
  browser.dispatchEvent(new Event("focus"));
  assert.equal(updates.at(-1), "protected");
  assert.equal(setAnalyticsChoice("allow"), false);
  browserPrivacy.globalPrivacyControl = false;

  values.clear();
  changeStorage(null);
  assert.equal(updates.at(-1), "unselected");
} finally {
  stop();
  peer.close();
  assert.equal(FakeChannel.peers.size,0,"broadcast listeners are closed");
}
const closed = updates.length;
browser.dispatchEvent(new Event("focus"));
browser.dispatchEvent(new Event("pageshow"));
changeStorage(analyticsPreferenceKey);
assert.equal(updates.length, closed);
console.log("Analytics preferences: unavailable storage, failed consent, failed withdrawal, browser privacy, and cross-tab events passed.");
