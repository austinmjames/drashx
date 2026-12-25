import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { pageTitleClass } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { recoveryLoginPath } from "@/lib/password-recovery";
import { currentRecoveryConfiguration } from "@/lib/password-recovery-server";
import { RecoveryRequestForm } from "./recovery-request-form";
export const metadata: Metadata = { title: "Forgot password · DrashX", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default function RecoveryPage(props: Props) {
  return <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-8 sm:px-6 sm:py-16">
    <Suspense fallback={<><Skeleton className="h-9 w-48" /><Skeleton className="h-16 w-full" /></>}>
      <RecoveryContent {...props} />
    </Suspense>
  </main>;
}
async function RecoveryContent({ searchParams }: Props) {
  const params = await searchParams;
  if (!currentRecoveryConfiguration()) notFound();
  return <>
    <h1 className={pageTitleClass}>Forgot password?</h1>
    <p className="text-sm leading-6 text-fg-secondary">Enter your account email and we’ll send you a link to choose a new password.</p>
    <RecoveryRequestForm />
    <Link href={recoveryLoginPath(params.next)} className="inline-flex min-h-11 w-fit items-center rounded-lg px-1 text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Back to log in</Link>
  </>;
}
