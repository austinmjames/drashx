import {mayPromptForFeedback,type FeedbackPromptPreference} from "./voluntary-feedback";

/** Finished work that is a fair moment to ask. It stays in this tab and says nothing about the work. */
const FINISHED="drashx:work-finished";
export const workFinished=()=>{window.dispatchEvent(new Event(FINISHED));};
export const onWorkFinished=(heard:()=>void)=>{window.addEventListener(FINISHED,heard);return()=>window.removeEventListener(FINISHED,heard);};

const key=(account:string)=>`drashx:feedback-prompt:${account}`;
function stored(account:string):FeedbackPromptPreference{
 const raw=localStorage.getItem(key(account));
 if(raw===null)return {lastShownAt:null,neverAsk:false};
 try{
  const value=JSON.parse(raw) as Partial<FeedbackPromptPreference>|null;
  if(value&&typeof value.neverAsk==="boolean"&&(value.lastShownAt===null||typeof value.lastShownAt==="number"))return {lastShownAt:value.lastShownAt,neverAsk:value.neverAsk};
 }catch{/* Unreadable: do not ask. */}
 return {lastShownAt:null,neverAsk:true};
}
const editing=()=>!!document.querySelector('[data-dx-authoring-dirty="true"],dialog[open]')||!!document.activeElement?.matches("input,textarea,[contenteditable=true]");
/** Whether to ask now. Says yes only once the time is stored, so a full or closed storage never asks twice. */
export function claimFeedbackPrompt(account:string,now=Date.now()):boolean{
 try{
  if(!mayPromptForFeedback(stored(account),now,{eligible:true,completedValueMoment:true,editing:editing()}))return false;
  const next=JSON.stringify({lastShownAt:now,neverAsk:false});
  localStorage.setItem(key(account),next);
  return localStorage.getItem(key(account))===next;
 }catch{return false;}
}
export function neverAskForFeedback(account:string){try{localStorage.setItem(key(account),JSON.stringify({lastShownAt:Date.now(),neverAsk:true}));}catch{/* Nothing to keep it in. */}}
