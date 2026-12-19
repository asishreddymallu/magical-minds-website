import type { Metadata, Viewport } from "next";
import { Nunito_Sans, Outfit } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import { Loader } from "@/components/loader/Loader";
import { LOADER_HEAD_SCRIPT } from "@/components/loader/loader-script";
import { Navbar } from "@/components/layout/Navbar";
import { SkipLink } from "@/components/layout/SkipLink";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { AppProviders } from "@/components/providers/AppProviders";
import { SITE_NAME } from "@/content/site";
import { publicEnv } from "@/lib/env/public-env";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description:
    "Online abacus classes that make maths feel like magic. Your child's journey, from the starting line to the stars.",
  applicationName: SITE_NAME,
};

export const viewport: Viewport = {
  themeColor: "#faf8f3",
  colorScheme: "light",
  // Lets the page use the whole screen so env(safe-area-inset-*) is real (navbar, WhatsApp button, footer).
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script below adds data-first-visit to <html> before React hydrates.
    <html lang="en" className={`${outfit.variable} ${nunitoSans.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Runs before the first paint: marks the first visit of a session so CSS can show the loader with no flash. */}
        <script dangerouslySetInnerHTML={{ __html: LOADER_HEAD_SCRIPT }} />
      </head>
      <body className="min-h-svh">
        <AppProviders>
          {/* First in the DOM, so it is the first Tab stop on every page. */}
          <SkipLink />
          {/* A fixed overlay with nothing focusable in it, so it does not change the Tab order. */}
          <Loader />
          <Navbar portalUrl={publicEnv.NEXT_PUBLIC_PORTAL_URL} />
          {children}
          <WhatsAppButton />
        </AppProviders>
      </body>
    </html>
  );
}
