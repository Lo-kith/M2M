import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mouth2Music — Voice to Instrument Studio",
  description:
    "Convert humming, whistling, singing, and mouth percussion into musical performances using browser-native DSP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0a0b] text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
