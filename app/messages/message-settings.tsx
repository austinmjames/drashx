import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { readMessageSettings } from "@/lib/direct-messages-server";
import { AudiencePicker } from "./audience-picker";

/** Settings row. Renders nothing while messages are switched off for the site. */
export async function MessageSettings() {
  const settings = await readMessageSettings();
  if (!settings) return null;
  return <section aria-labelledby="message-settings" className="mt-5 grid min-w-0 gap-2 border-t border-border-subtle pt-4">
    <h3 id="message-settings"><Link prefetch={false} href="/messages" className="inline-flex min-h-11 items-center gap-1 rounded-lg text-base font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">Messages<ChevronRight className="size-4 text-fg-secondary rtl:rotate-180" aria-hidden="true" /></Link></h3>
    <AudiencePicker initial={settings.audience} />
  </section>;
}
