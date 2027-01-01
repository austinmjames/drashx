import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { decodeUsernameStatus } from "@/lib/username-status";

/** #230: beside an owner's invitation controls once someone has joined. Information only: nothing is limited or charged. */
export async function ComparePlansLink() {
  const supabase = await createClient();
  const status = supabase ? await supabase.rpc("my_username_status") : null;
  // When the plan cannot be read, say nothing rather than suggest Pro to someone who has it.
  if (!status || status.error || decodeUsernameStatus(status.data)?.pro !== false) return null;
  return <Link href="/pricing" prefetch={false} className="inline-flex min-h-11 w-fit items-center rounded-lg text-sm text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring">Compare Free and Pro</Link>;
}
