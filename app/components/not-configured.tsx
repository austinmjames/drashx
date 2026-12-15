import { StatusNotice } from "@/app/components/status-notice";
export function NotConfigured() {
  return (
    <StatusNotice tone="warning">
      Supabase is not configured. Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
      <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to sign in and open projects.
    </StatusNotice>
  );
}
