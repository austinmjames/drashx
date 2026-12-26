"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { acceptLegal } from "@/app/actions/legal";
import { accountButtonClass } from "@/app/components/account-fields";
import { LegalAgreement } from "@/app/components/legal-agreement";

function AcceptanceButton({ agreed }: { agreed: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={!agreed || pending}
      aria-busy={pending || undefined}
      className={accountButtonClass}
    >
      <ButtonProgress pending={pending}><Check aria-hidden="true" className="size-4" />Accept terms</ButtonProgress>
    </button>
  );
}

export function LegalAcceptanceForm({ next, revision }: { next: string; revision: string }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <form action={acceptLegal} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <LegalAgreement revision={revision} checked={agreed} onCheckedChange={setAgreed} />
      <AcceptanceButton agreed={agreed} />
    </form>
  );
}
