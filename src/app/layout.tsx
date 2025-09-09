import type { Metadata } from "next";

import { Raleway } from "next/font/google"

import "./globals.css";
import TopBanner from "./components/banner/topbanner"
import Dropdown from "./components/navbar/dropdown";
import Footer from "./components/banner/footer";

const raleway = Raleway({ 
  subsets: ['latin'], 
  weight: ['400', '700'] 
});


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
        className={`${raleway.className} antialiased`}
      >
        <Dropdown />
        <TopBanner />
        {children}
        <Footer />
      </body>
    </html>
  );
}
