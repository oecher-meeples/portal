import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { getRealSessionTier } from "@/lib/auth/session";
import { PageViewBeacon } from "@/components/layout/page-view-beacon";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { AppShell } from "@/components/layout/app-shell";
import { EventTestBanner } from "@/components/layout/event-test-banner";
import { BackgroundPattern } from "@/components/layout/background-pattern";
import { CryptoRandomUuidPolyfill } from "@/components/layout/crypto-randomuuid-polyfill";
import { StaleDeploymentNotice } from "@/components/ui/stale-deployment-notice";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Oecher Meeples – Ludothek & Vereinsportal",
  description:
    "Der Brettspielverein für Aachen und Umgebung: Termine, News, Ludothek und Vereinsleben.",
  icons: {
    icon: "/icons/meeple-150x150.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // #653: Admin-Aufrufe zählen nicht. Echte Rolle statt Preview-Ansicht; die
  // Collect-Route bleibt anonym, der Ausschluss passiert hier beim Rendern.
  const trackPageViews = (await getRealSessionTier()) !== "admin";

  return (
    <html
      lang="de"
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col antialiased">
        <CryptoRandomUuidPolyfill />
        <BackgroundPattern />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          <EventTestBanner />
          <AppShell>{children}</AppShell>
          <StaleDeploymentNotice />
        </ThemeProvider>
        {trackPageViews && <PageViewBeacon />}
      </body>
    </html>
  );
}
