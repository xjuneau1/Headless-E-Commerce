import type { Metadata } from "next";
import "./globals.css";
import TopBanner from "./components/banner/topbanner"
import Footer from "./components/banner/footer";
import Navbar from "./components/navbar/navbar";
import { CartProvider } from "./components/cart/CartContext";

export const metadata: Metadata = {
  title: "Atlantic Compressor",
  description: "Industrial Air Compressors, Air Dryer, Air Tools, Air Accessories, Air Fittings, Air Hose, Air Filters, Air Pumps, Vacuum Pumps, Air Compressor Parts",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`antialiased`}
      >
        <CartProvider>
          <TopBanner />
          <Navbar />
          {children}
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
