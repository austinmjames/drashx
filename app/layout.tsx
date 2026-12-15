import type { Metadata, Viewport } from "next";
import { Arimo, Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AccountPrefsSync } from "./components/account-prefs-sync";
import { PageScrollbar } from "./components/page-scrollbar";
import { ReaderPrefsSync } from "./components/reader-prefs-sync";
import { SiteFooter } from "./components/site-footer";
import { SiteHeader } from "./components/site-header";
import { greekFont, hebrewFont } from "@/lib/fonts";
import { readerPrefsInitScript } from "@/lib/reader-prefs";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const arimo = Arimo({
  variable: "--font-arimo",
  subsets: ["latin"],
  weight: "600",
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = { viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "DrashX",
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
  description:
    "Collaborative Bible commentary: original-language text, an editable English translation, and notes that export to a print book.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${arimo.variable} ${geistSans.variable} ${geistMono.variable} ${hebrewFont.variable} ${greekFont.variable} dx-scroll h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: readerPrefsInitScript() }} />
      </head>
      <body className="dx-mobile-nav-layout flex min-h-full flex-col bg-canvas text-fg-primary">
        <ReaderPrefsSync />
        <Suspense fallback={null}>
          <AccountPrefsSync />
        </Suspense>
        <PageScrollbar />
        <Suspense fallback={<div className="h-14 border-b border-border-subtle bg-canvas" />}>
          <SiteHeader />
        </Suspense>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
