import type { Metadata, Viewport } from "next";
import { dmSans, spaceMono } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "GainChain — Train. Earn. Evolve.",
  description: "AI-powered gym tracking with BTC rewards",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#050d1a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
