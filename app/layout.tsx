import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Portfolio Tracker | Real-Time Crypto & Stock Dashboard",
  description:
    "Professional real-time crypto & stock trading dashboard with live SSE streaming, candlestick charts, alerts, and P&L calculations.",
  keywords: ["crypto", "stock", "portfolio", "real-time", "trading", "dashboard"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body style={{ overflow: "hidden" }}>
        {children}
      </body>
    </html>
  );
}
