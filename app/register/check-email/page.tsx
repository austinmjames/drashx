import { pageTitleClass } from "@/app/components/page-header";
import type { Metadata } from "next";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { authenticationButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { ResendConfirmationForm } from "./resend-confirmation-form";
import { signupNextPath } from "@/lib/signup-retry";

export const metadata: Metadata = {
  title: "Confirm your email · DrashX",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function CheckEmailPage(props: Props) {
  return <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-start gap-5 px-4 py-10 sm:px-6 sm:py-16">
    <div className="inline-grid size-12 place-items-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
      <MailCheck aria-hidden="true" className="size-6" />
    </div>
    <h1 className={pageTitleClass}>Confirm your email</h1>
    <p className="leading-6 text-fg-secondary">
      Open the confirmation email from DrashX and follow the link to finish setting up your account.
    </p>
    <p className="text-sm leading-6 text-fg-secondary">
      Don’t see it? Check spam or junk. If you entered the wrong email address, you can go back and use a different one.
    </p>
    <Suspense fallback={<div className="grid w-full gap-3" aria-busy="true"><Skeleton className="h-12 w-48" /><Skeleton className="h-11 w-44" /></div>}>
      <CheckEmailLinks {...props} />
    </Suspense>
  </main>;
}

async function CheckEmailLinks({ searchParams }: Props) {
  const { next } = await searchParams;
  const safeNext=signupNextPath(next);
  const target = encodeURIComponent(safeNext);
  return <div className="flex w-full flex-col items-start gap-2">
    <ResendConfirmationForm next={safeNext}/>
    <Link href={`/login?next=${target}&notice=confirm`} className={authenticationButtonClass}>Go to log in</Link>
    <Link href={`/register?next=${target}`} className="inline-flex min-h-11 items-center rounded-lg px-1 text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
      Use a different email
    </Link>
  </div>;
}
