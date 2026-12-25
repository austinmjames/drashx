import "server-only";
import { createClient } from "@supabase/supabase-js";
import { recoveryConfiguration } from "./password-recovery-settings";

export function currentRecoveryConfiguration() {
  return recoveryConfiguration(process.env);
}

/** Recovery credentials live only in this request's memory, not the browser's SSR session. */
export function isolatedRecoveryClient(config: NonNullable<ReturnType<typeof currentRecoveryConfiguration>>) {
  return createClient(config.provider, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "implicit" },
  });
}
