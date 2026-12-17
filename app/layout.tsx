import type { Metadata, Viewport } from "next";
import SiteAnalytics from "@/components/SiteAnalytics";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SiteChrome from "@/components/SiteChrome";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: "БСС МТКП | Большая студенческая система",
  description: "Единая точка входа для студентов МТКП: конспекты, преподаватели, инструменты.",
  icons: { icon: { url: "/brand/rocket.svg", type: "image/svg+xml" } },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "БСС МТКП",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f5ee" }, { media: "(prefers-color-scheme: dark)", color: "#131c19" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <SiteChrome><Navbar /></SiteChrome>
          <main id="main-content" tabIndex={-1} className="desk-frame desk-main flex-grow">
            {children}
          </main>
          <SiteChrome><Footer /><SiteAnalytics /></SiteChrome>
        </ThemeProvider>
      </body>
    </html>
  );
}
