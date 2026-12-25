import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { decodeAdminAccess } from "./site-admin";

/** Null unless the database says this account is a site administrator. */
export const readAdminAccess = cache(async () => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return null;
  const { data, error } = await supabase.rpc("my_admin_access");
  return error ? null : decodeAdminAccess(data);
});
