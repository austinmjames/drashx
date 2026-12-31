import type { Metadata, Viewport } from "next";
import { Geist_Mono, Roboto } from "next/font/google";
import { Suspense } from "react";
import { AnalyticsConsent } from "./components/analytics-preferences";
import { analyticsControls } from "@/lib/analytics-controls";
import { analyticsVisitor } from "@/lib/analytics-visitor";
import { WorkspaceFooter } from "./components/workspace-footer";
import { headers } from "next/headers";
import { currentUser } from "@/lib/supabase/server";
import {IdentityCardProvider} from "./components/identity-card-provider";
import { RouteFeedbackProvider } from "./components/route-feedback";
import { WorkspaceConfirmationProvider } from "./components/guarded-workspace-link";
import { ActionToastViewport } from "./components/action-toast";
import { AccountPrefsSync } from "./components/account-prefs-sync";
import { PageScrollbar } from "./components/page-scrollbar";
import { ReaderPrefsSync } from "./components/reader-prefs-sync";
import { SiteFooter } from "./components/site-footer";
import { PublishedBooksLink } from "./components/published-books-link";
import { publishedBooksEnabled } from "@/lib/published-books-server";
import { showWorkspaceFooter } from "@/lib/workspace-footer";
import { SiteHeader } from "./components/site-header";
import { SiteHeaderPlaceholder } from "./components/site-header-placeholder";
import { GlobalNavigation } from "./components/global-navigation";
import { GlobalNavigationPlaceholder } from "./components/global-navigation-client";
import { SkipToMain } from "./components/skip-to-main";
import { greekFont, hebrewFont } from "@/lib/fonts";
import { readerPrefsInitScript } from "@/lib/reader-prefs";
import { siteUrl } from "@/lib/site-url";
import { publicMetadata } from "@/lib/public-page-metadata";
import { homeDescription } from "@/lib/home-share-brand";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  display: "swap",
});

// Only the interface font is needed on every page. The browser fetches the others where their text appears.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const viewport: Viewport = { viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  ...publicMetadata("DrashX", homeDescription, "/"),
  ...((process.env.GOOGLE_SITE_VERIFICATION || "RWHuu2KQgsJlR3iEq59d2mAznwvjUYv575kNmgsq-vc")
    ? { verification: { google: (process.env.GOOGLE_SITE_VERIFICATION || "RWHuu2KQgsJlR3iEq59d2mAznwvjUYv575kNmgsq-vc") } }
    : {}),
};

async function FooterWithVerifiedMetrics() {
  const [metrics,{user},requestHeaders]=await Promise.all([analyticsControls(),currentUser(),headers()]);
  const visitor=metrics.shown?await analyticsVisitor():null;
  const path=requestHeaders.get("x-drashx-navigation-path")??"/";
  const extra=publishedBooksEnabled()&&showWorkspaceFooter(path,Boolean(user))?<Suspense fallback={null}><PublishedBooksLink/></Suspense>:null;
  return <><WorkspaceFooter signedIn={Boolean(user)} initialPath={path}><SiteFooter metrics={metrics.shown} metricsVerified={metrics.verified} extra={extra}/></WorkspaceFooter>{visitor && <AnalyticsConsent {...visitor} verified={metrics.verified && visitor.known} />}</>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${roboto.variable} ${geistMono.variable} ${hebrewFont.variable} ${greekFont.variable} dx-scroll h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: readerPrefsInitScript() }} />
      </head>
      <body className="dx-mobile-nav-layout flex min-h-full flex-col bg-canvas text-fg-primary">
        <RouteFeedbackProvider><WorkspaceConfirmationProvider><IdentityCardProvider enabled={process.env.DRASHX_IDENTITY_CARDS_ENABLED==="1"}>
        <SkipToMain />
        <ReaderPrefsSync />
        <ActionToastViewport />
        <Suspense fallback={null}>
          <AccountPrefsSync />
        </Suspense>
        <PageScrollbar />
        <Suspense fallback={<SiteHeaderPlaceholder />}>
          <SiteHeader />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
          <Suspense fallback={<Suspense fallback={null}><GlobalNavigationPlaceholder /></Suspense>}><GlobalNavigation /></Suspense>
          <div data-dx-route-content className="in-[body:has([data-dx-route-skeleton])]:isolate flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
        <Suspense fallback={null}><FooterWithVerifiedMetrics /></Suspense>
        </IdentityCardProvider></WorkspaceConfirmationProvider></RouteFeedbackProvider>
      </body>
    </html>
  );
}
