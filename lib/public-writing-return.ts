import {publicPassageHref} from "./project-passage";

/** A guest chose a specific canonical verse, not a generic project creation.
 * The return opens commentary but never creates a project or writes a note. */
export function publicWritingReturn(book:string,chapter:number,verse:number,end?:number){
 return publicPassageHref(book,chapter,verse,end)+"&openCommentary=1#verse-number-"+verse;
}

export function publicWritingSignup(book:string,chapter:number,verse:number,end?:number){
 return "/register?"+new URLSearchParams({returnTo:publicWritingReturn(book,chapter,verse,end)});
}

export function withOpenCommentary(href:string){
 const u=new URL(href,"https://drashx.invalid");
 u.searchParams.set("openCommentary","1");
 return u.pathname+u.search+u.hash;
}
