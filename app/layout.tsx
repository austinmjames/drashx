import type { Metadata, Viewport } from "next";
import { Arimo, Geist, Geist_Mono, Roboto } from "next/font/google";
import { Suspense } from "react";
import { AnalyticsConsent } from "./components/analytics-preferences";
import { verifiedAnalyticsControls } from "@/lib/analytics-controls";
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

// The current homepage keeps its existing typography until its final redesign.
const arimo = Arimo({ variable: "--font-arimo", subsets: ["latin"], weight: "600", display: "swap", preload: false });
const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap", preload: false });

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
  const [metrics,{user},requestHeaders]=await Promise.all([verifiedAnalyticsControls(),currentUser(),headers()]);
  const visitor=metrics?await analyticsVisitor():null;
  return <><WorkspaceFooter signedIn={Boolean(user)} initialPath={requestHeaders.get("x-drashx-navigation-path")??"/"}><SiteFooter metrics={metrics}/></WorkspaceFooter>{visitor && <AnalyticsConsent {...visitor} />}</>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${roboto.variable} ${arimo.variable} ${geist.variable} ${geistMono.variable} ${hebrewFont.variable} ${greekFont.variable} dx-scroll h-full antialiased`}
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
          <div data-dx-route-content className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
        <Suspense fallback={null}><FooterWithVerifiedMetrics /></Suspense>
        </IdentityCardProvider></WorkspaceConfirmationProvider></RouteFeedbackProvider>
      </body>
    </html>
  );
}
