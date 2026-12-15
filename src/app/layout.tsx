import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { AppProvider } from "@/lib/store/context";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Where Is Java Guru",
  description: "Your friends' KIIT timetables in one place: who's free, who's in class, and which room on Campus 25.",
  applicationName: "Where Is Java Guru",
  appleWebApp: { capable: true, title: "JavaGuru", statusBarStyle: "black-translucent" },
  // Search Console ownership, needed for Google to verify the sign-in branding.
  verification: { google: "TfNpZCFrHL2iGG7CuLmKL8VTtUn7iUuPNDN5G3ghUD0" },
};

export const viewport: Viewport = {
  themeColor: "#0b0c0f",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body className="min-h-dvh">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
