import Link from "next/link";

/** Unticked agreement control. The visible sentence is the required agreement. */
export function LegalAgreement({ checked, onCheckedChange, revision }: {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  revision: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name="legal_revision" value={revision} />
      <label className="flex min-h-11 items-start gap-3 py-1 text-sm leading-6">
        <input
          name="agree"
          type="checkbox"
          value="yes"
          required
          checked={checked}
          onChange={onCheckedChange ? (event) => onCheckedChange(event.target.checked) : undefined}
          className="mt-1 size-4 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        />
        <span>
          I agree to the{" "}
          <Link href="/legal/terms" className="underline underline-offset-4">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="underline underline-offset-4">
            Privacy Policy
          </Link>
        </span>
      </label>
      <p className="text-sm leading-6 text-foreground/70">
        The Terms include the{" "}
        <Link href="/legal/acceptable-use" className="underline underline-offset-4">
          Acceptable Use
        </Link>{" "}
        policy. You confirm that you are at least 13, or at least 16 if you live in the European
        Union.
      </p>
    </div>
  );
}
