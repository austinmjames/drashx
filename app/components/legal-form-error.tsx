import { StatusNotice } from "./status-notice";

export function LegalFormError({ children }: { children: string }) {
  return <StatusNotice tone="error">{children}</StatusNotice>;
}
