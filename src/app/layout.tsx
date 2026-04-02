
import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Navbar from "./components/navbar/navbar";
import Footer from "./components/banner/footer";
import TopBanner from "./components/banner/topbanner";
import { CartProvider } from "./lib/cartProvider";
import { Oswald } from "next/font/google";

export const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-oswald",
});

export const metadata: Metadata = {
  title: "Atlantic Compressor | Industrial Air Compressors, Air Dryers, and Accessories",
  description:
    "Industrial Air Compressors, Air Dryer, Air Tools, Air Accessories, Air Fittings, Air Hose, Air Filters, Air Pumps, Vacuum Pumps, Air Compressor Parts",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {

  return (
    <html lang="en">
      <body className={`antialiased ${oswald.className} font-sans bg-gray-50 text-gray-900 tracking-wider`}>
        <CartProvider>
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
