import { CircleX } from "lucide-react";

export function LegalFormError({ children }: { children: string }) {
  return (
    <p className="flex items-start gap-2 text-sm leading-6" role="alert">
      <CircleX aria-hidden="true" strokeWidth={1.5} className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
