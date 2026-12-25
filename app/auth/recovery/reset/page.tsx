import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { pageFrame } from "@/app/components/page-frame";
import { pageTitleClass } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { currentRecoveryConfiguration } from "@/lib/password-recovery-server";
import { RecoveryResetForm } from "./recovery-reset-form";

export const metadata: Metadata = { title: "Reset password · DrashX", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function ResetPasswordPage() {
  return <main className={pageFrame("narrow")}>
    <Suspense fallback={<><Skeleton className="h-9 w-48" /><Skeleton className="h-16 w-full" /></>}>
      <ResetContent />
    </Suspense>
  </main>;
}
async function ResetContent() {
  await connection();
  if (!currentRecoveryConfiguration()) notFound();
  return <><h1 className={pageTitleClass}>Reset password</h1><RecoveryResetForm /></>;
}
