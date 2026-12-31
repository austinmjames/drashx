import { readdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {FilePlus2} from "lucide-react";
import {AddAction,AddActionLink,actionButtonClass} from "../app/components/action-button";
import {accountButtonClass,accountSecondaryButtonClass,authenticationButtonClass} from "../app/components/account-fields";

const text=renderToStaticMarkup(createElement(AddAction,{label:"Add commentary"}));
assert.match(text,/<button[^>]+type="button"/);assert.match(text,/data-add-action="label"/);assert.match(text,/aria-hidden="true"/);assert.match(text,/<span>Add commentary<\/span>/);
const icon=renderToStaticMarkup(createElement(AddAction,{label:"Add article",icon:FilePlus2,iconOnly:true,disabled:true}));
assert.match(icon,/data-add-action="icon"/);assert.match(icon,/aria-label="Add article"/);assert.match(icon,/title="Add article"/);assert.match(icon,/disabled=""/);assert(!icon.includes("<span>Add article</span>"));
const submit=renderToStaticMarkup(createElement(AddAction,{label:"Add credit",type:"submit",form:"credit-form",name:"operation",value:"add"}));assert.match(submit,/type="submit"/);assert.match(submit,/form="credit-form"/);assert.match(submit,/name="operation"/);
const link=renderToStaticMarkup(createElement(AddActionLink,{label:"New project",href:"/projects/new",variant:"primary",prefetch:false}));assert.match(link,/<a[^>]+href="\/projects\/new"/);assert.match(link,/data-add-action="label"/);
for(const variant of ["primary","tonal","quiet","outlined"] as const){
 const label=actionButtonClass(variant),icon=actionButtonClass(variant,true);
 assert(label.includes("min-h-11")&&label.includes("min-w-11")&&label.includes("px-4")&&label.includes("text-sm"));
 assert(icon.includes("size-11")&&icon.includes("p-0")&&!icon.includes("px-4"));
 assert(label.includes("focus-visible:before:outline-focus-ring")&&icon.includes("focus-visible:before:outline-focus-ring"));
 assert(label.includes("disabled:text-fg-secondary")&&icon.includes("disabled:text-fg-secondary"));
 assert(label.includes("aria-disabled:text-fg-secondary")&&icon.includes("aria-disabled:text-fg-secondary"));
 if(variant==="primary")assert(label.includes("disabled:before:bg-md-secondary-container")&&icon.includes("aria-disabled:before:bg-md-secondary-container"));
 assert(!label.includes("min-h-12"));
}
assert.match(actionButtonClass("tonal"),/before:border-border-subtle.*before:bg-md-dialog.*text-fg-primary/);
assert(!actionButtonClass("tonal").split(" ").some(name=>/^(?:before:)?bg-md-secondary-container$/.test(name)),"gray fill only while pressed");
assert.match(actionButtonClass("primary"),/before:bg-md-primary text-md-on-primary/);
assert.equal(accountButtonClass,actionButtonClass("primary"));assert.equal(accountSecondaryButtonClass,actionButtonClass("tonal"));
assert(authenticationButtonClass.includes("min-h-12")&&!authenticationButtonClass.includes("min-h-11"));
// Secondary buttons take their fill, hover and focus from the shared class (#565). The gray fill marks a chosen state only.
for(const file of readdirSync("app",{recursive:true,encoding:"utf8"}).filter(name=>name.endsWith(".tsx"))){
 for(const [text] of readFileSync(`app/${file}`,"utf8").matchAll(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/gu)){
  if(/(?<!\S)hover:bg-md-secondary-container/u.test(text))assert.fail(`${file}: use actionButtonClass for this hover`);
  if(/min-h-11/u.test(text)&&/rounded-full/u.test(text))assert.ok(!/(?<!\S)bg-md-secondary-container/u.test(text),`${file}: a secondary button uses actionButtonClass`);
 }
}
console.log("Shared AddAction button/link semantics, explicit icon names, disabled/focus targets, four semantic variants and 48px auth exception PASS");
