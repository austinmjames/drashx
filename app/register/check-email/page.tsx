import {authReturnFromQuery} from "@/lib/auth-return-path";
import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { authenticationButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { ResendConfirmationForm } from "./resend-confirmation-form";


export const metadata: Metadata = {
  title: "Confirm your email · DrashX",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function CheckEmailPage(props: Props) {
  return <main className={pageFrame("narrow")}>
    <PageHeader title="Confirm your email" />
    <p className="leading-6 text-fg-secondary">
      Before you log in, open the confirmation link in the email from DrashX. Check spam if you don’t see it.
    </p>
    <Suspense fallback={<div className="grid w-full gap-3" aria-busy="true"><Skeleton className="h-12 w-48" /><Skeleton className="h-11 w-44" /></div>}>
      <CheckEmailLinks {...props} />
    </Suspense>
  </main>;
}

async function CheckEmailLinks({ searchParams }: Props) {
  const safeNext=authReturnFromQuery(await searchParams);
  const target = encodeURIComponent(safeNext);
  return <div className="flex w-full flex-col items-start gap-2">
    <ResendConfirmationForm next={safeNext}/>
    <Link href={`/login?next=${target}&notice=confirm`} className={authenticationButtonClass}>Go to log in</Link>
    <Link href={`/register?next=${target}`} className="inline-flex min-h-11 items-center rounded-lg px-1 text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
      Use a different email
    </Link>
  </div>;
}
