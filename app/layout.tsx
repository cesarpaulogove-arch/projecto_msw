
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

import Providers from "./providers";
import LayoutContent from "./components/LayoutContent";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MSW BUSINESS | Tecnologia e Soluções Electrónicas",
  description:
    "MSW BUSINESS — Loja de componentes electrónicos, equipamentos tecnológicos e soluções para projectos de electrónica.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt"
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-gray-50">
        <Providers>
          <LayoutContent>
            {children}
          </LayoutContent>
        </Providers>
      </body>
    </html>
  );
}
