"use server";
import {revalidatePath} from "next/cache";
import {currentUser} from "@/lib/supabase/server";
import {publishedBooksEnabled} from "@/lib/published-books-server";
import {decodePublishedBookOwnerState,validatePublishedBookDecision,sameBook,validatePublishedBookInput} from "@/lib/published-book-contract";

/** `changed`: another tab, or the review, was first. The person looks again; nothing is sent twice for them. */
export type PublishedBookResult="ok"|"changed"|"failed";
const whole=(value:unknown,min:number):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=min;
const refresh=()=>{revalidatePath("/projects/[slug]/published-book","page");revalidatePath("/published-projects/[publicId]","page");revalidatePath("/published");};

/** Saves the owner's listing and asks for a review, or removes it when `book` is null. */
export async function setPublishedBook(projectId:number,revision:number,book:unknown):Promise<PublishedBookResult>{
 const input=book===null?null:validatePublishedBookInput(book);
 // Removing must work even while the feature is switched off.
 if(!whole(projectId,1)||!whole(revision,0)||book!==null&&(!input||!publishedBooksEnabled()))return "failed";
 const {supabase,user}=await currentUser();if(!supabase||!user)return "failed";
 const {data,error}=await supabase.rpc("set_my_published_book",{p_project:projectId,p_revision:revision,p_opt_in:!!input,p_url:input?.url??null,p_title:input?.title??null,
  p_author:input?.authorName??null,p_blurb:input?.blurb??null,p_showcase:input?.showcase??false});
 if(!error&&data===true){refresh();return "ok";}
 const now=await supabase.rpc("my_published_book",{p_project:projectId}),state=now.error?null:decodePublishedBookOwnerState(now.data);
 if(!state)return "failed";
 // The first answer may have been lost on the way back. What was asked for is already there.
 if(input?sameBook(state,input)&&state.declinedReason===null:state.url===null){refresh();return "ok";}
 return state.revision!==revision?"changed":"failed";
}
/** Approves this exact revision under one work key, or takes the approval back. The database refuses anyone who is not a site administrator. */
export async function reviewPublishedBook(projectId:number,revision:number,input:unknown):Promise<PublishedBookResult>{
 const decision=validatePublishedBookDecision(input);
 if(!whole(projectId,1)||!whole(revision,1)||!decision||decision.action==="approve"&&!publishedBooksEnabled())return "failed";
 const {supabase,user}=await currentUser();if(!supabase||!user)return "failed";
 const {data,error}=await supabase.rpc("admin_review_published_book",{p_project:projectId,p_revision:revision,p_decision:decision.action,
  p_work_key:decision.action==="approve"?decision.workKey:null,p_evidence:decision.action==="approve"?decision.evidence:null,
  p_reason:decision.action==="decline"?decision.reason:null});
 if(error)return "failed";
 if(data!==true)return "changed";
 refresh();revalidatePath("/admin/published-books");return "ok";
}
