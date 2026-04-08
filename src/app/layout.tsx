
import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Navbar from "./components/navbar/navbar";
import Footer from "./components/banner/footer";
import TopBanner from "./components/banner/topbanner";
import { CartProvider } from "./lib/cartProvider";
import { Oswald } from "next/font/google";
import { siteConfig, siteThemeStyles } from "./lib/siteConfig";

export const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-oswald",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.company.siteUrl),
  title: siteConfig.seo.title,
  description: siteConfig.seo.description,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`antialiased ${oswald.className} font-sans tracking-wider`}
        style={siteThemeStyles}
      >
        <CartProvider>
          <TopBanner />
          <Suspense fallback={null}>
            <Navbar />
          </Suspense>
          {children}
        </CartProvider>
        <Footer />
      </body>
    </html>
  );
}
