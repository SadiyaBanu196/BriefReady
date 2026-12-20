import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefReady — AI Requirement Analyzer",
  description:
    "Turn vague client project descriptions into grounded requirements, ambiguity flags, an editable project brief, deliverables checklist, and prioritized client questions.",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body className="min-h-screen overflow-x-clip bg-white text-slate-900">
        {children}
      </body>
    </html>
  );
}
