import type { Metadata, Viewport } from "next";
import { Inter, Titillium_Web } from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--nf-inter", display: "swap" });
const display = Titillium_Web({ subsets: ["latin"], weight: ["400", "600", "700", "900"], variable: "--nf-display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "SportsCentral — Every Sport. Every Statistic. One Place.", template: "%s · SportsCentral" },
  description:
    "A universal sports statistics hub: live standings, results, schedules, athletes, teams and historical records. Formula 1 available now.",
};

export const viewport: Viewport = { themeColor: "#070708" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-f1 focus:px-4 focus:py-2">
          Skip to content
        </a>
        <Navbar />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
