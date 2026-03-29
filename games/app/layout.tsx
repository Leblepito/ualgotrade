import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({ src: "./fonts/inter-var.woff2", variable: "--font-inter", display: "swap" });
const spaceGrotesk = localFont({ src: "./fonts/space-grotesk-var.woff2", variable: "--font-space", display: "swap" });

export const metadata: Metadata = {
  title: "U2Algo Games",
  description: "Simple indicator learning games for Elliott Wave, Support/Resistance, and Market Structure.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} font-sans bg-black text-slate-200 antialiased selection:bg-cyan-500/30 selection:text-cyan-200`}
      >
        {/* Skip to main content — keyboard accessibility */}
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:rounded-lg focus:bg-cyan-500 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-black">
          Skip to main content
        </a>
        <div className="fixed inset-0 z-[-1] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-black via-black to-black opacity-100 pointer-events-none"></div>
        {children}
      </body>
    </html>
  );
}
