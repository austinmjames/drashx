import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { decodeMessageSettings } from "./direct-messages";

/** Null when messages are switched off for the site or for this account. */
export const readMessageSettings = cache(async () => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return null;
  const { data, error } = await supabase.rpc("my_message_settings");
  return error ? null : decodeMessageSettings(data);
});
