import type { Metadata } from "next";
import { Anton, Archivo, Courier_Prime } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { ThemeProvider } from "@/components/theme-provider";
import { PageTransition } from "@/components/page-transition";
import { MultiplayerCursors } from "@/components/multiplayer-cursors";
import { GalaxyMode } from "@/components/galaxy-mode";
import { ManilaDaylight } from "@/components/manila-daylight";
import "./globals.css";

/*
 * Three families, three jobs (DESIGN-PHILOSOPHY.md, principle 7):
 * Anton for packet fronts and headings, Archivo for reading, Courier Prime for
 * typewritten labels and figures.
 */
const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin", "latin-ext"],
  weight: "400",
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
});

const courierPrime = Courier_Prime({
  variable: "--font-courier",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Regee Casaña",
  description:
    "Software engineer and technical lead in Bataan, Philippines. I design, architect and build production systems, from enterprise Zendesk integrations and cloud services to IoT platforms.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${anton.variable} ${archivo.variable} ${courierPrime.variable} antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange={false}>
          <div className="crt-overlay" aria-hidden="true" />
          <ManilaDaylight />
          {/* live cursors are other people, and this also counts visits site-wide */}
          <MultiplayerCursors />
          <GalaxyMode />
          <PageTransition>{children}</PageTransition>
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
