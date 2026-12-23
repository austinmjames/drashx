"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {bookCreditForm} from "@/lib/book-credit-manager";

export async function saveBookCredit(form:FormData){
 const params=bookCreditForm(form);
 if(!params)redirect("/profile/credits?error=invalid");
 const {supabase,user}=await currentUser();
 if(!supabase||!user)redirect("/login?next=/profile/credits");
 const result=await supabase.rpc("manage_my_book_credits",params);
 if(result.error||result.data!==true)redirect("/profile/credits?error=stale");
 revalidatePath("/profile/credits");revalidatePath("/profile");revalidatePath("/projects","layout");
 redirect("/profile/credits?saved=1");
}
