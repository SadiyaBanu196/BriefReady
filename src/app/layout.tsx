import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BRIEFREADY — AI Requirement Analyzer",
  description:
    "Turn vague client project descriptions into grounded requirements, ambiguity flags, an editable project brief, deliverables checklist, and prioritized client questions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-clip bg-[#f6f7f9] text-slate-900">
        {children}
      </body>
    </html>
  );
}
