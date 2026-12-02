import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";

import "./globals.css";
import { LanguageProvider } from "@/i18n/LanguageProvider";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Hotel Management System",
  description: "Comprehensive Hotel Management System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr">
      <body className={vazirmatn.variable}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
