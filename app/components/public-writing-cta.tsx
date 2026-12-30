import Link from "next/link";
import {currentUser} from "@/lib/supabase/server";
import {publicWritingSignup} from "@/lib/public-writing-return";
import {accountSecondaryButtonClass} from "./account-fields";

/** Guests can opt in at the exact reference. Never market another project to
 * signed-in users, and never imply that the public snapshot itself is editable. */
export async function PublicWritingCTA({book,chapter,verse,end}:{book:string;chapter:number;verse:number;end?:number}){
 const {user}=await currentUser();
 if(user)return null;
 return <div className="flex flex-wrap items-center gap-2 text-sm text-fg-secondary">
  <Link href={publicWritingSignup(book,chapter,verse,end)} prefetch={false} className={accountSecondaryButtonClass}>Start a note for free</Link>
  <span>Write privately, on your own project.</span>
 </div>;
}
